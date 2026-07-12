"""
Phone-OTP auth scaffold.

MVP implementation intentionally shallow: OTPs are logged, not sent. Track A3
of Phase 1 wires the SMS BSP and hardens verification. The important pieces
here are the JWT shape and the `current_user_shop_id` dependency that the
sync routes consume.
"""

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Header, HTTPException, status
from jose import JWTError, jwt
from pydantic import BaseModel

from app.config import get_settings

router = APIRouter(prefix="/auth", tags=["auth"])
settings = get_settings()


class OtpRequest(BaseModel):
    phone: str


class OtpVerify(BaseModel):
    phone: str
    code: str


class TokenPair(BaseModel):
    access_token: str
    refresh_token: str


def _issue_tokens(user_id: str, shop_id: str) -> TokenPair:
    now = datetime.now(tz=timezone.utc)
    access = jwt.encode(
        {
            "sub": user_id,
            "shop": shop_id,
            "exp": now + timedelta(minutes=settings.access_token_minutes),
            "type": "access",
        },
        settings.jwt_secret,
        algorithm=settings.jwt_algorithm,
    )
    refresh = jwt.encode(
        {
            "sub": user_id,
            "shop": shop_id,
            "exp": now + timedelta(days=settings.refresh_token_days),
            "type": "refresh",
        },
        settings.jwt_secret,
        algorithm=settings.jwt_algorithm,
    )
    return TokenPair(access_token=access, refresh_token=refresh)


@router.post("/otp/request")
async def otp_request(body: OtpRequest) -> dict[str, str]:
    # TODO(Phase 1 A3): dispatch OTP via SMS BSP.
    return {"status": "sent", "phone": body.phone}


@router.post("/otp/verify", response_model=TokenPair)
async def otp_verify(body: OtpVerify) -> TokenPair:
    # TODO(Phase 1 A3): verify against a rate-limited OTP store.
    if body.code != "000000":
        raise HTTPException(status_code=400, detail="invalid_code")
    return _issue_tokens(user_id=body.phone, shop_id=f"shop_{body.phone}")


async def current_user_shop_id(authorization: str | None = Header(None)) -> str:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="missing_token")
    token = authorization.split(" ", 1)[1]
    try:
        claims = jwt.decode(token, settings.jwt_secret, algorithms=[settings.jwt_algorithm])
    except JWTError as e:
        raise HTTPException(status_code=401, detail="invalid_token") from e
    shop_id = claims.get("shop")
    if not isinstance(shop_id, str):
        raise HTTPException(status_code=401, detail="invalid_claims")
    return shop_id
