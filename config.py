import os
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    # Application settings
    APP_NAME: str = "Face Recognition AI Service"
    APP_VERSION: str = "1.0.0"
    DEBUG: bool = os.getenv("DEBUG", "False").lower() == "true"
    
    # Server settings
    HOST: str = os.getenv("HOST", "0.0.0.0")
    PORT: int = int(os.getenv("PORT", "8000"))
    
    # Face recognition settings
    FACE_MODEL: str = os.getenv("FACE_MODEL", "Facenet512")  # Options: VGG-Face, Facenet, Facenet512, OpenFace, DeepFace, DeepID, ArcFace, Dlib
    DETECTOR_BACKEND: str = os.getenv("DETECTOR_BACKEND", "opencv")  # Options: opencv, ssd, dlib, mtcnn, retinaface
    DISTANCE_METRIC: str = os.getenv("DISTANCE_METRIC", "cosine")  # Options: cosine, euclidean, euclidean_l2
    
    # Thresholds
    MATCH_THRESHOLD: float = float(os.getenv("MATCH_THRESHOLD", "0.4"))  # Cosine distance threshold
    MIN_FACE_CONFIDENCE: float = float(os.getenv("MIN_FACE_CONFIDENCE", "0.9"))
    
    # Image processing
    MAX_IMAGE_SIZE: int = int(os.getenv("MAX_IMAGE_SIZE", "2048"))  # Max width/height in pixels
    
    class Config:
        env_file = ".env"
        case_sensitive = True

settings = Settings()
