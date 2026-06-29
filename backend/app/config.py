from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parent.parent
ENV_FILE = BASE_DIR / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ENV_FILE, extra="ignore")

    database_url: str = "sqlite:///./axis-dev.db"
    jwt_secret: str = "development-only-change-me"
    cors_origins: str = "http://localhost:3000"

    supabase_url: str | None = None
    supabase_jwks_url: str | None = None
    supabase_audience: str | None = None
    supabase_anon_key: str | None = None
    supabase_service_role_key: str | None = None

    auth_cookie_access_name: str = "axis_access_token"
    auth_cookie_refresh_name: str = "axis_refresh_token"
    auth_cookie_secure: bool = False
    auth_cookie_samesite: str = "lax"
    auth_access_token_ttl_seconds: int = 900
    auth_refresh_token_ttl_seconds: int = 2592000
    auth_magic_link_redirect_url: str = "http://localhost:3000/auth/verify"

    # Google Gemini / AI Studio - AI infrastructure configuration
    gemini_api_key: str | None = None
    gemini_model: str = "models/text-bison-001"
    gemini_endpoint: str | None = None  # optional custom endpoint

    # Generation defaults
    gemini_max_tokens: int = 1024
    gemini_temperature: float = 0.0
    gemini_top_p: float | None = None

    # Retry logic (used by GeminiService)
    gemini_retries: int = 3
    gemini_retry_base_delay: float = 0.5
    gemini_retry_jitter: float = 0.1

    # Rate limiting (QPS)
    gemini_rate_limit_qps: float = 5.0

    # Streaming + parsing behavior
    gemini_streaming_enabled: bool = True
    gemini_stream_json_parsing: bool = True  # parse JSON when present
    gemini_json_max_capture_chars: int = 200_000  # cap raw output included in errors

    # Request format variants (AI Studio can differ by model/endpoint)
    # - "text" uses {prompt: "...", ...}
    # - "contents_parts" uses {contents:[{parts:[{text:"..."}]}], ...} if needed
    gemini_request_format: str = "text"


settings = Settings()
