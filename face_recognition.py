import base64
import io
import numpy as np
from PIL import Image
import cv2
from deepface import DeepFace
from typing import List, Tuple, Optional, Dict, Any
import logging

from .config import settings

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class FaceRecognitionService:
    def __init__(self):
        self.model_name = settings.FACE_MODEL
        self.detector_backend = settings.DETECTOR_BACKEND
        self.distance_metric = settings.DISTANCE_METRIC
        self.match_threshold = settings.MATCH_THRESHOLD
        
        logger.info(f"Initialized FaceRecognitionService with model: {self.model_name}")
        logger.info(f"Detector backend: {self.detector_backend}")
    
    def _decode_base64_image(self, base64_string: str) -> np.ndarray:
        """
        Decode base64 image string to numpy array
        """
        try:
            # Remove data URI scheme if present
            if ',' in base64_string:
                base64_string = base64_string.split(',')[1]
            
            # Decode base64
            image_data = base64.b64decode(base64_string)
            
            # Convert to PIL Image
            image = Image.open(io.BytesIO(image_data))
            
            # Convert to RGB if needed
            if image.mode != 'RGB':
                image = image.convert('RGB')
            
            # Resize if too large
            max_size = settings.MAX_IMAGE_SIZE
            if image.width > max_size or image.height > max_size:
                image.thumbnail((max_size, max_size), Image.Resampling.LANCZOS)
            
            # Convert to numpy array
            img_array = np.array(image)
            
            return img_array
            
        except Exception as e:
            logger.error(f"Error decoding image: {str(e)}")
            raise ValueError(f"Failed to decode image: {str(e)}")
    
    def extract_embedding(self, image_data: str) -> Tuple[List[float], float, bool, Dict[str, Any]]:
        """
        Extract face embedding from image
        Returns: (embedding, confidence, face_detected, metadata)
        """
        try:
            # Decode image
            img_array = self._decode_base64_image(image_data)
            
            # Extract embedding using DeepFace
            result = DeepFace.represent(
                img_path=img_array,
                model_name=self.model_name,
                detector_backend=self.detector_backend,
                enforce_detection=True,
                align=True
            )
            
            if not result or len(result) == 0:
                return [], 0.0, False, {}
            
            # Get the first face (we only process one face per image)
            face_data = result[0]
            embedding = face_data['embedding']
            
            # Get face area for confidence calculation
            facial_area = face_data.get('facial_area', {})
            
            # Calculate a simple confidence based on face size
            if facial_area:
                face_width = facial_area.get('w', 0)
                face_height = facial_area.get('h', 0)
                face_area = face_width * face_height
                
                # Normalize confidence (larger faces = higher confidence)
                img_area = img_array.shape[0] * img_array.shape[1]
                confidence = min(face_area / (img_area * 0.1), 1.0)  # Face should be at least 10% of image
            else:
                confidence = 0.95
            
            metadata = {
                'facial_area': facial_area,
                'embedding_dimension': len(embedding),
                'quality': 'high' if confidence > 0.9 else 'medium' if confidence > 0.7 else 'low'
            }
            
            logger.info(f"Successfully extracted embedding with confidence: {confidence}")
            
            return embedding, confidence, True, metadata
            
        except ValueError as e:
            if "Face could not be detected" in str(e):
                logger.warning("No face detected in image")
                return [], 0.0, False, {'error': 'No face detected'}
            else:
                logger.error(f"Error extracting embedding: {str(e)}")
                raise
        except Exception as e:
            logger.error(f"Unexpected error extracting embedding: {str(e)}")
            raise
    
    def calculate_distance(self, embedding1: List[float], embedding2: List[float]) -> float:
        """
        Calculate distance between two embeddings
        """
        emb1 = np.array(embedding1)
        emb2 = np.array(embedding2)
        
        if self.distance_metric == 'cosine':
            # Cosine distance
            distance = 1 - np.dot(emb1, emb2) / (np.linalg.norm(emb1) * np.linalg.norm(emb2))
        elif self.distance_metric == 'euclidean':
            # Euclidean distance
            distance = np.linalg.norm(emb1 - emb2)
        elif self.distance_metric == 'euclidean_l2':
            # Normalized Euclidean distance
            distance = np.sqrt(np.sum((emb1 - emb2) ** 2))
        else:
            # Default to cosine
            distance = 1 - np.dot(emb1, emb2) / (np.linalg.norm(emb1) * np.linalg.norm(emb2))
        
        return float(distance)
    
    def match_face(self, image_data: str, stored_embedding: List[float]) -> Tuple[bool, float, float]:
        """
        Match face in image against stored embedding
        Returns: (is_match, confidence, distance)
        """
        try:
            # Extract embedding from new image
            embedding, face_confidence, face_detected, _ = self.extract_embedding(image_data)
            
            if not face_detected:
                return False, 0.0, float('inf')
            
            # Calculate distance
            distance = self.calculate_distance(embedding, stored_embedding)
            
            # Determine if it's a match
            is_match = distance <= self.match_threshold
            
            # Convert distance to confidence score (inverse relationship)
            if self.distance_metric == 'cosine':
                # Cosine distance is between 0 and 2, where 0 is perfect match
                confidence = max(0, 1 - distance)
            else:
                # For euclidean, we use a different scaling
                confidence = max(0, 1 - (distance / 10))  # Assuming max meaningful distance is ~10
            
            logger.info(f"Match result: {is_match}, Distance: {distance:.4f}, Confidence: {confidence:.4f}")
            
            return is_match, confidence, distance
            
        except Exception as e:
            logger.error(f"Error matching face: {str(e)}")
            raise
    
    def find_best_match(
        self, 
        image_data: str, 
        embeddings: List[Dict[str, Any]]
    ) -> Tuple[bool, Optional[str], Optional[float], Optional[float]]:
        """
        Find best match from a list of stored embeddings
        Returns: (matched, user_id, confidence, distance)
        """
        try:
            # Extract embedding from new image
            embedding, face_confidence, face_detected, _ = self.extract_embedding(image_data)
            
            if not face_detected:
                return False, None, None, None
            
            best_match_user_id = None
            best_distance = float('inf')
            best_confidence = 0.0
            
            # Compare against all stored embeddings
            for emb_data in embeddings:
                user_id = emb_data['userId']
                stored_emb = emb_data['embedding']
                
                distance = self.calculate_distance(embedding, stored_emb)
                
                if distance < best_distance:
                    best_distance = distance
                    best_match_user_id = user_id
                    
                    # Calculate confidence
                    if self.distance_metric == 'cosine':
                        best_confidence = max(0, 1 - distance)
                    else:
                        best_confidence = max(0, 1 - (distance / 10))
            
            # Check if best match meets threshold
            matched = best_distance <= self.match_threshold
            
            if matched:
                logger.info(f"Best match found: User {best_match_user_id}, Distance: {best_distance:.4f}")
                return True, best_match_user_id, best_confidence, best_distance
            else:
                logger.info(f"No match found. Best distance: {best_distance:.4f}, Threshold: {self.match_threshold}")
                return False, None, None, None
            
        except Exception as e:
            logger.error(f"Error finding best match: {str(e)}")
            raise
    
    def verify_face_quality(self, image_data: str) -> Tuple[bool, List[str], List[str]]:
        """
        Verify if the face image is of good quality
        Returns: (is_good_quality, issues, recommendations)
        """
        try:
            img_array = self._decode_base64_image(image_data)
            
            issues = []
            recommendations = []
            
            # Check image resolution
            height, width = img_array.shape[:2]
            if width < 200 or height < 200:
                issues.append("Image resolution too low")
                recommendations.append("Use a higher resolution image (at least 640x480)")
            
            # Check brightness
            gray = cv2.cvtColor(img_array, cv2.COLOR_RGB2GRAY)
            brightness = np.mean(gray)
            
            if brightness < 50:
                issues.append("Image too dark")
                recommendations.append("Improve lighting conditions")
            elif brightness > 200:
                issues.append("Image too bright")
                recommendations.append("Reduce lighting or exposure")
            
            # Check if face can be detected
            try:
                faces = DeepFace.extract_faces(
                    img_path=img_array,
                    detector_backend=self.detector_backend,
                    enforce_detection=True
                )
                
                if len(faces) == 0:
                    issues.append("No face detected")
                    recommendations.append("Ensure face is clearly visible and centered")
                elif len(faces) > 1:
                    issues.append("Multiple faces detected")
                    recommendations.append("Ensure only one face is in the frame")
                else:
                    # Check face size
                    face = faces[0]
                    facial_area = face.get('facial_area', {})
                    face_width = facial_area.get('w', 0)
                    face_height = facial_area.get('h', 0)
                    
                    face_size_ratio = (face_width * face_height) / (width * height)
                    
                    if face_size_ratio < 0.1:
                        issues.append("Face too small in frame")
                        recommendations.append("Move closer to camera or zoom in")
                    elif face_size_ratio > 0.9:
                        issues.append("Face too close to camera")
                        recommendations.append("Move back from camera")
                        
            except Exception as e:
                issues.append("Face detection failed")
                recommendations.append("Ensure face is clearly visible and well-lit")
            
            is_good_quality = len(issues) == 0
            
            return is_good_quality, issues, recommendations
            
        except Exception as e:
            logger.error(f"Error verifying face quality: {str(e)}")
            raise

# Global instance
face_service = FaceRecognitionService()
