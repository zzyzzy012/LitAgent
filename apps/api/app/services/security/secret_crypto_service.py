from pathlib import Path

from cryptography.fernet import Fernet, InvalidToken

from app.core.config import settings

KEY_FILENAME = "model_config.key"


class SecretCryptoError(Exception):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


def encrypt_secret(secret: str) -> str:
    normalized_secret = secret.strip()
    if not normalized_secret:
        raise SecretCryptoError("SECRET_EMPTY", "API Key 不能为空")
    return _fernet().encrypt(normalized_secret.encode("utf-8")).decode("utf-8")


def decrypt_secret(ciphertext: str) -> str:
    try:
        return _fernet().decrypt(ciphertext.encode("utf-8")).decode("utf-8")
    except InvalidToken as error:
        raise SecretCryptoError("SECRET_DECRYPT_FAILED", "API Key 解密失败，请检查本地密钥文件") from error


def _fernet() -> Fernet:
    return Fernet(_load_or_create_key())


def _load_or_create_key() -> bytes:
    key_dir = Path(settings.secret_key_storage_dir).resolve()
    key_dir.mkdir(parents=True, exist_ok=True)
    key_path = (key_dir / KEY_FILENAME).resolve()

    if not key_path.is_relative_to(key_dir):
        raise SecretCryptoError("SECRET_KEY_PATH_INVALID", "本地密钥文件路径无效")

    if key_path.exists():
        return key_path.read_bytes().strip()

    # 本地单用户部署下自动生成主密钥；该文件已通过 .gitignore 排除，不能提交到 Git。
    key = Fernet.generate_key()
    key_path.write_bytes(key)
    return key
