from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import logging

from .config import settings
from .models import (
    ExtractEmbeddingRequest,
    ExtractEmbeddingResponse,
    MatchFaceRequest,
    MatchFaceResponse,
    FindBestMatchRequest,
    FindBestMatchResponse,
    VerifyQualityRequest,
    VerifyQualityResponse,
    HealthResponse
)
from .face_recognition import face_service

# Configure logging
logging.basicConfig(
    level=logging.INFO if not settings.DEBUG else logging.DEBUG,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Create FastAPI app
app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="AI microservice for face recognition and embedding extraction",
    docs_url="/docs" if settings.DEBUG else None,
    redoc_url="/redoc" if settings.DEBUG else None,
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, specify allowed origins
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/", tags=["Root"])
async def root():
    """Root endpoint"""
    return {
        "message": "Face Recognition AI Service",
        "version": settings.APP_VERSION,
        "status": "running"
    }

@app.get("/health", response_model=HealthResponse, tags=["Health"])
async def health_check():
    """Health check endpoint"""
    return HealthResponse(
        status="healthy",
        model=settings.FACE_MODEL,
        detector=settings.DETECTOR_BACKEND,
        version=settings.APP_VERSION
    )

@app.post("/api/extract-embedding", response_model=ExtractEmbeddingResponse, tags=["Face Recognition"])
async def extract_embedding(request: ExtractEmbeddingRequest):
    """
    Extract face embedding from image
    """
    try:
        logger.info("Extracting face embedding...")
        
        embedding, confidence, face_detected, metadata = face_service.extract_embedding(
            request.image_data
        )
        
        if not face_detected:
            return ExtractEmbeddingResponse(
                success=False,
                embedding=[],
                confidence=0.0,
                face_detected=False,
                message="No face detected in the image"
            )
        
        return ExtractEmbeddingResponse(
            success=True,
            embedding=embedding,
            confidence=confidence,
            face_detected=True,
            metadata=metadata,
            message="Face embedding extracted successfully"
        )
        
    except ValueError as e:
        logger.error(f"Validation error: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e)
        )
    except Exception as e:
        logger.error(f"Error extracting embedding: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to extract face embedding: {str(e)}"
        )

@app.post("/api/match-face", response_model=MatchFaceResponse, tags=["Face Recognition"])
async def match_face(request: MatchFaceRequest):
    """
    Match face in image against stored embedding
    """
    try:
        logger.info("Matching face against stored embedding...")
        
        is_match, confidence, distance = face_service.match_face(
            request.image_data,
            request.stored_embedding
        )
        
        return MatchFaceResponse(
            success=True,
            is_match=is_match,
            confidence=confidence,
            distance=distance,
            threshold=settings.MATCH_THRESHOLD,
            message="Match successful" if is_match else "No match found"
        )
        
    except ValueError as e:
        logger.error(f"Validation error: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e)
        )
    except Exception as e:
        logger.error(f"Error matching face: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to match face: {str(e)}"
        )

@app.post("/api/find-best-match", response_model=FindBestMatchResponse, tags=["Face Recognition"])
async def find_best_match(request: FindBestMatchRequest):
    """
    Find best matching face from a list of stored embeddings
    """
    try:
        logger.info(f"Finding best match among {len(request.embeddings)} stored embeddings...")
        
        if not request.embeddings:
            return FindBestMatchResponse(
                success=False,
                matched=False,
                message="No embeddings provided for matching"
            )
        
        # Convert Pydantic models to dicts
        embeddings = [
            {"userId": emb.userId, "embedding": emb.embedding}
            for emb in request.embeddings
        ]
        
        matched, user_id, confidence, distance = face_service.find_best_match(
            request.image_data,
            embeddings
        )
        
        if matched:
            return FindBestMatchResponse(
                success=True,
                matched=True,
                user_id=user_id,
                confidence=confidence,
                distance=distance,
                message=f"Match found for user {user_id}"
            )
        else:
            return FindBestMatchResponse(
                success=True,
                matched=False,
                message="No matching face found"
            )
        
    except ValueError as e:
        logger.error(f"Validation error: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e)
        )
    except Exception as e:
        logger.error(f"Error finding best match: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to find best match: {str(e)}"
        )

@app.post("/api/verify-quality", response_model=VerifyQualityResponse, tags=["Face Recognition"])
async def verify_quality(request: VerifyQualityRequest):
    """
    Verify face image quality and provide recommendations
    """
    try:
        logger.info("Verifying face image quality...")
        
        is_good_quality, issues, recommendations = face_service.verify_face_quality(
            request.image_data
        )
        
        return VerifyQualityResponse(
            success=True,
            is_good_quality=is_good_quality,
            issues=issues,
            recommendations=recommendations,
            message="Quality check complete"
        )
        
    except ValueError as e:
        logger.error(f"Validation error: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e)
        )
    except Exception as e:
        logger.error(f"Error verifying quality: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to verify quality: {str(e)}"
        )

@app.exception_handler(HTTPException)
async def http_exception_handler(request, exc):
    """Custom HTTP exception handler"""
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "success": False,
            "message": exc.detail,
        }
    )

@app.exception_handler(Exception)
async def general_exception_handler(request, exc):
    """General exception handler"""
    logger.error(f"Unhandled exception: {str(exc)}")
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={
            "success": False,
            "message": "Internal server error",
        }
    )

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "app.main:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=settings.DEBUG
    )
