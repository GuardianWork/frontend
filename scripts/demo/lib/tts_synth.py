"""Synthesises narration lines with edge-tts in one process.

Called by lib/tts.mjs as:
    uv run --with edge-tts python tts_synth.py <jobs.json>

Input:  { "voice": "...", "rate": "+0%", "items": [{ "id", "text", "file" }] }
Output: JSON on stdout with the ids that succeeded.

The service drops connections when asked for several voices at once, so lines
are synthesised sequentially with a few retries.
"""

import asyncio
import json
import os
import sys

import edge_tts


async def synth(item, voice, rate):
    last_error = None
    for attempt in range(3):
        try:
            communicate = edge_tts.Communicate(item["text"], voice, rate=rate)
            # Write next to the target, then rename, so a dropped connection
            # never leaves a half file in the cache.
            partial = f"{item['file']}.part"
            await communicate.save(partial)
            if os.path.getsize(partial) < 1024:
                raise RuntimeError("empty audio")
            os.replace(partial, item["file"])
            return item["id"], None
        except Exception as error:  # noqa: BLE001 - provider errors vary
            last_error = str(error)
            await asyncio.sleep(1.5 * (attempt + 1))
    return item["id"], last_error


async def main():
    with open(sys.argv[1], encoding="utf-8") as handle:
        job = json.load(handle)

    voice = job["voice"]
    rate = job.get("rate", "+0%")
    done = []
    failed = {}
    for item in job["items"]:
        item_id, error = await synth(item, voice, rate)
        if error:
            failed[item_id] = error
        else:
            done.append(item_id)
    print(json.dumps({"done": done, "failed": failed}))
    if failed:
        sys.exit(1)


if __name__ == "__main__":
    asyncio.run(main())
