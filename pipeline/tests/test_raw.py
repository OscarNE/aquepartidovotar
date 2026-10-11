import json

from aqpv.raw import RawStore


def test_put_same_content_is_idempotent(tmp_path):
    with RawStore("src", root=tmp_path) as s:
        a, new_a = s.put("k/1", "http://x/1", b"hola", ".txt")
        b, new_b = s.put("k/1", "http://x/1", b"hola", ".txt")
    assert new_a and not new_b and a == b
    assert len((tmp_path / "src/manifest.jsonl").read_text().splitlines()) == 1


def test_changed_content_keeps_both_snapshots(tmp_path):
    with RawStore("src", root=tmp_path) as s:
        old, _ = s.put("k", "u", b"v1", ".txt")
        new, is_new = s.put("k", "u", b"v2", ".txt")
    assert is_new and s.file(old).read_bytes() == b"v1" and s.read("k") == b"v2"
    reloaded = RawStore("src", root=tmp_path)
    assert reloaded.latest("k") == new


def test_immutable_fetch_skips_network_when_present(tmp_path):
    calls = []

    def get(url):
        calls.append(url)
        return b"x"

    with RawStore("src", root=tmp_path) as s:
        s.fetch("k", "u", get, ".bin")
        s.fetch("k", "u", get, ".bin")
        s.fetch("m", "u", get, ".bin", mutable=True)
        s.fetch("m", "u", get, ".bin", mutable=True)
    assert len(calls) == 3


def test_fresh_clone_restores_file_without_new_snapshot(tmp_path):
    with RawStore("src", root=tmp_path) as s:
        snap, _ = s.put("k", "u", b"x", ".bin")
    s.file(snap).unlink()  # clon nuevo: manifiesto sí, fichero no
    with RawStore("src", root=tmp_path) as s:
        assert not s.is_present("k")
        _, new = s.fetch("k", "u", lambda url: b"x", ".bin")
        assert not new and s.is_present("k")
    lines = (tmp_path / "src/manifest.jsonl").read_text().splitlines()
    assert [json.loads(line)["sha256"] for line in lines] == [snap.sha256]
