import json
import os
from pathlib import Path
import subprocess
import tempfile
from threading import Thread
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
import unittest
from unittest.mock import patch

import server
from waitress import create_server


class TestBackend(unittest.TestCase):
    def request(self, path, auth=True):
        result = {}
        token = "k" * 40
        env = {"PATH_INFO": path, "REQUEST_METHOD": "POST",
               "HTTP_AUTHORIZATION": "Bearer " + token if auth else ""}
        def start(status, headers):
            result.update(status=int(status[:3]), headers=dict(headers))
        with patch.dict(os.environ, MEDIA_TOKEN=token):
            result["data"] = b"".join(server.application(env, start))
        return result

    def test_guards(self):
        path = "/file/BV1234567890.mp4"
        self.assertEqual(self.request(path, False)["status"], 403)
        self.assertEqual(self.request("/file/https://example.com")["status"], 400)
        with server.slot:
            self.assertEqual(self.request(path)["status"], 429)
        for error, code in [(ValueError, 422), (OverflowError, 413), (TimeoutError, 504)]:
            with patch.object(server, "generate", side_effect=error):
                self.assertEqual(self.request(path)["status"], code)

    def test_formats(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            subprocess.run(["ffmpeg", "-loglevel", "error", "-f", "lavfi", "-i",
                            "color=c=blue:s=320x180:d=2", "-f", "lavfi", "-i",
                            "sine=frequency=440:duration=2", "-c:v", "libx264",
                            "-c:a", "aac", str(root/"demo.mp4")], check=True)
            http = ThreadingHTTPServer(("127.0.0.1", 0),
                partial(SimpleHTTPRequestHandler, directory=temp))
            Thread(target=http.serve_forever, daemon=True).start()
            self.addCleanup(http.server_close)
            self.addCleanup(http.shutdown)
            url = "http://127.0.0.1:%d/demo.mp4" % http.server_port
            metadata = root/"fixture.json"
            metadata.write_text(json.dumps(dict(id="BV1234567890", title="Test", url=url,
                duration=2, ext="mp4", height=180, vcodec="avc1", acodec="aac",
                extractor="generic", extractor_key="Generic", webpage_url=url)))
            original = server.build_command
            service = create_server(server.application, host="127.0.0.1", port=0)
            Thread(target=service.run, daemon=True).start()
            self.addCleanup(service.close)
            self.addCleanup(service.task_dispatcher.shutdown)
            def offline(video_id, fmt):
                args = original(video_id, fmt)
                self.assertEqual(args[-1], "https://www.bilibili.com/video/BV1234567890/")
                return args[:-2] + ["--load-info-json", str(metadata)]
            with patch.object(server, "build_command", offline):
                with patch.dict(os.environ, MEDIA_TOKEN="k"*40,
                                MEDIA_ORIGIN="http://127.0.0.1:"+str(service.effective_port)):
                    subprocess.run(["node", str(Path(__file__).with_name("integration.mjs"))],
                                   check=True, timeout=50)
                for fmt, expected in [("mp4", ["h264","aac"]), ("mp3", ["mp3"])]:
                    with self.subTest(fmt=fmt):
                        response = self.request("/file/BV1234567890."+fmt)
                        self.assertEqual(response["status"], 200, response["data"][:80])
                        output = root/("output."+fmt)
                        output.write_bytes(response["data"])
                        probe = subprocess.check_output(["ffprobe","-v","error","-of","json",
                            "-show_entries","stream=codec_name",str(output)])
                        self.assertEqual([s["codec_name"] for s in json.loads(probe)["streams"]], expected)
                        subprocess.run(["ffmpeg","-v","error","-xerror","-i",str(output),
                                        "-f","null","-"],check=True)

if __name__ == "__main__":
    unittest.main()

