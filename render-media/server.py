"""Single-instance media service. Only accept canonical IDs from the site Worker."""
from yt_dlp import YoutubeDL
import hmac
import json
import os
from pathlib import Path
import re
import signal
import subprocess
import sys
import tempfile
import threading
import time

LIMIT = 80 * 1024 * 1024
slot = threading.BoundedSemaphore(1)


def build_command(video_id, fmt):
    selector = ("bv[ext=mp4][vcodec^=avc1][height<=720]+ba[ext=m4a]/"
                "b[ext=mp4][height<=720]" if fmt == "mp4" else "ba[ext=m4a]/ba/b")
    args = [sys.executable, "-m", "yt_dlp", "--ignore-config", "--no-cache-dir",
            "--no-playlist", "--no-progress", "--no-warnings", "--quiet",
            "--js-runtimes", "node", "--socket-timeout", "12", "--retries", "1",
            "--fragment-retries", "1", "--abort-on-unavailable-fragments",
            "--match-filters", "!is_live & duration <= 1200",
            "--max-filesize", str(LIMIT), "-f", selector, "-o", "media.%(ext)s"]
    if fmt == "mp3":
        args += ["-x", "--audio-format", "mp3", "--audio-quality", "192K"]
    else:
        args += ["--merge-output-format", "mp4"]
    code, _, page = video_id.partition("-")
    watch = "https://www.bilibili.com/video/" + code + "/" + ("?p=" + page if page else "")
    return args + ["--", watch]


def disk_usage(folder):
    size = 0
    for path in folder.iterdir():
        try:
            size += path.stat().st_size
        except FileNotFoundError:
            pass  # yt-dlp renames completed fragments
    return size


def generate(folder, video_id, fmt):
    # Keep the shared credential out of child processes.
    env = {k: v for k, v in os.environ.items() if k != "MEDIA_TOKEN"}
    errors = folder / "errors.txt"
    with errors.open("wb") as log, subprocess.Popen(build_command(video_id, fmt), cwd=folder, env=env,
                          stdout=subprocess.DEVNULL, stderr=log,
                          start_new_session=os.name == "posix") as child:
        deadline = time.monotonic() + 90
        while child.poll() is None:
            if time.monotonic() > deadline or disk_usage(folder) > 2 * LIMIT:
                if os.name == "posix":
                    try:
                        os.killpg(child.pid, signal.SIGKILL)
                    except ProcessLookupError:
                        pass
                else:
                    subprocess.run(["taskkill", "/pid", str(child.pid), "/T", "/F"],
                                   capture_output=True)
                    child.kill()
                raise TimeoutError()
            time.sleep(0.25)
    output = folder / ("media." + fmt)
    if child.returncode or not output.is_file() or not output.stat().st_size:
        message = errors.read_text(encoding="utf-8", errors="replace").lower()
        # Avoid logging request URLs, user input, cookies or response bodies.
        reason = next((category for fragment, category in [
            ("http error 412", "verification"), ("-352", "verification"), ("not a bot", "verification"), ("sign in", "login"),
            ("http error 403", "forbidden"), ("http error 429", "rate_limit"),
            ("timed out", "timeout"), ("requested format", "format"),
            ("certificate verify", "certificate"), ("ffmpeg", "conversion"),
            ("video unavailable", "unavailable"), ("private video", "private"),
        ] if fragment in message), "filtered" if not child.returncode else "unknown")
        print("Media processing failed:", reason, child.returncode, flush=True)
        if reason in ("verification", "login"):
            raise PermissionError()
        raise ValueError()
    if output.stat().st_size > LIMIT:
        raise OverflowError()
    return output


def application(environ, start_response):
    def status(code, message):
        start_response(code, [("Content-Type", "application/json"), ("Cache-Control", "no-store")])
        return json.dumps({"status": message}).encode()

    path = environ["PATH_INFO"]
    if path == "/health":
        yield status("200 OK", "ok")
        return
    token = os.environ.get("MEDIA_TOKEN", "")
    if len(token) < 32 or not hmac.compare_digest(
            environ.get("HTTP_AUTHORIZATION", "").encode(), ("Bearer " + token).encode()):
        yield status("403 Forbidden", "forbidden")
        return
    info = re.fullmatch(r"/info/(BV[A-Za-z0-9]{10}|av[1-9]\d{0,17})", path)
    if info and environ["REQUEST_METHOD"] == "POST":
        code = info.group(1)
        try:
            with YoutubeDL({"quiet": True, "cachedir": False, "socket_timeout": 10}, auto_init=False) as client:
                with client.urlopen("https://www.bilibili.com/video/" + code + "/") as response:
                    html = response.read(4194304).decode("utf8")
            marker = re.search(r"window\.__INITIAL_STATE__\s*=\s*", html)
            if not marker:
                raise ValueError()
            state, _ = json.JSONDecoder().raw_decode(html, marker.end())
            data = state["videoData"]
            summary = {key: data.get(key) for key in ("title", "pic", "rights", "owner", "pages")}
            body = json.dumps({"code": 0, "data": summary}).encode()
        except Exception as exc:
            print("Metadata unavailable:", type(exc).__name__, flush=True)
            yield status("502 Bad Gateway", "metadata unavailable")
            return
        start_response("200 OK", [("Content-Type", "application/json"), ("Cache-Control", "no-store")])
        yield body
        return
    match = re.fullmatch(r"/file/((?:BV[A-Za-z0-9]{10}|av[1-9]\d{0,17})(?:-[1-9]\d{0,3})?)\.(mp4|mp3)", path)
    if not match or environ["REQUEST_METHOD"] != "POST":
        yield status("400 Bad Request", "invalid")
        return
    if not slot.acquire(blocking=False):
        yield status("429 Too Many Requests", "busy")
        return
    try:
        with tempfile.TemporaryDirectory(prefix="ayang-") as tmp:
            video_id, fmt = match.groups()
            try:
                output = generate(Path(tmp), video_id, fmt)
            except TimeoutError:
                yield status("504 Gateway Timeout", "timeout")
                return
            except OverflowError:
                yield status("413 Content Too Large", "size")
                return
            except PermissionError:
                yield status("424 Failed Dependency", "source_verification")
                return
            except (ValueError, OSError):
                yield status("422 Unprocessable Entity", "unavailable")
                return
            mime = "video/mp4" if fmt == "mp4" else "audio/mpeg"
            with output.open("rb") as stream:
                start_response("200 OK", [("Content-Type", mime),
                    ("Content-Length", str(output.stat().st_size)), ("Cache-Control", "no-store")])
                while chunk := stream.read(65536):
                    yield chunk
    finally:
        slot.release()


if __name__ == "__main__":
    from waitress import serve
    if len(os.getenv("MEDIA_TOKEN", "")) < 32:
        raise SystemExit("Set MEDIA_TOKEN to a random secret of at least 32 characters")
    serve(application, host=os.getenv("HOST", "127.0.0.1"), port=int(os.getenv("PORT", "8788")),
          threads=4, max_request_body_size=1024, channel_timeout=180)

