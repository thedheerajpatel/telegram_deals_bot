import asyncio
from telethon import TelegramClient
from telethon.sessions import StringSession

API_ID = 35485943
API_HASH = "e4f203b0d1782bece32c6c4506cc3602"

async def main():
    async with TelegramClient(StringSession(), API_ID, API_HASH) as client:
        session_str = client.session.save()
        print("\n" + "="*50)
        print("YOUR TELETHON STRING SESSION (Keep it secret):")
        print(session_str)
        print("="*50 + "\n")
        with open("session_string.txt", "w") as f:
            f.write(session_str)

if __name__ == "__main__":
    asyncio.run(main())
