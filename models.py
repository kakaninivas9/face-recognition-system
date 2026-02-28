from pydantic import BaseModel, Field, validator
from typing import List, Optional, Dict, Any

class ImageData(BaseModel):
    image_data: str = Field(..., description="Base64 encoded image with data URI scheme")
    
    @validator('image_data')
    def validate_image_data(cls, v):
        if not v.startswith('data:image/'):
            raise ValueError('Image data must be a data URI starting with data:image/')
        return v

class ExtractEmbeddingRequest(ImageData):
    pass

class ExtractEmbeddingResponse(BaseModel):
    success: bool
    embedding: List[float]
    confidence: float
    face_detected: bool
    metadata: Optional[Dict[str, Any]] = None
    message: Optional[str] = None

class MatchFaceRequest(BaseModel):
    image_data: str = Field(..., description="Base64 encoded image")
    stored_embedding: List[float] = Field(..., description="Previously stored face embedding")

class MatchFaceResponse(BaseModel):
    success: bool
    is_match: bool
    confidence: float
    distance: float
    threshold: float
    message: Optional[str] = None

class EmbeddingData(BaseModel):
    userId: str = Field(..., description="User ID associated with embedding")
    embedding: List[float] = Field(..., description="Face embedding vector")

class FindBestMatchRequest(BaseModel):
    image_data: str = Field(..., description="Base64 encoded image")
    embeddings: List[EmbeddingData] = Field(..., description="List of stored embeddings to match against")

class FindBestMatchResponse(BaseModel):
    success: bool
    matched: bool
    user_id: Optional[str] = None
    confidence: Optional[float] = None
    distance: Optional[float] = None
    message: Optional[str] = None

class VerifyQualityRequest(ImageData):
    pass

class VerifyQualityResponse(BaseModel):
    success: bool
    is_good_quality: bool
    issues: List[str] = []
    recommendations: List[str] = []
    message: Optional[str] = None

class HealthResponse(BaseModel):
    status: str
    model: str
    detector: str
    version: str
