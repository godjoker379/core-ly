import os
from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase

MONGODB_URL = os.getenv("MONGODB_URL", "mongodb://localhost:27017")
MONGODB_DB = os.getenv("MONGODB_DB", "corely")

client: AsyncIOMotorClient | None = None


def get_client() -> AsyncIOMotorClient:
    global client
    if client is None:
        client = AsyncIOMotorClient(MONGODB_URL, serverSelectionTimeoutMS=5000)
    return client


def get_db() -> AsyncIOMotorDatabase:
    return get_client()[MONGODB_DB]


async def close_db() -> None:
    global client
    if client is not None:
        client.close()
        client = None
