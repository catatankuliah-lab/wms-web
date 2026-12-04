/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useRef, useState } from "react";
import Hls from "hls.js";
import { Icon } from "@iconify/react";

export default function CameraStreamPlayer({
  protocol = "HLS",
  streamUrl = "",
  snapshotUrl = "",
  reloadKey = 0
}) {
  const videoRef = useRef(null);
  const [imgError, setImgError] = useState(false);
  const [streamError, setStreamError] = useState("");

  const proto = String(protocol || "").toUpperCase();
  const activeUrl =
    proto === "SNAPSHOT_URL" ? streamUrl || snapshotUrl : streamUrl;

  const sep = activeUrl ? (activeUrl.includes("?") ? "&" : "?") : "";
  const cacheBustedUrl = activeUrl ? `${activeUrl}${sep}_t=${reloadKey}` : "";

  useEffect(() => {
    setImgError(false);
    setStreamError("");
  }, [activeUrl, reloadKey]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !activeUrl || proto !== "HLS") return;

    let hls;

    if (Hls.isSupported()) {
      hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true
      });
      hls.loadSource(activeUrl);
      hls.attachMedia(video);
      hls.on(Hls.Events.ERROR, (_, data) => {
        if (data?.fatal) {
          setStreamError(
            "Stream HLS gagal dimuat. Cek koneksi atau URL bridge."
          );
        }
      });
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = activeUrl;
    } else {
      setStreamError("Browser tidak mendukung pemutaran HLS.");
    }

    return () => {
      if (hls) {
        hls.destroy();
      }
    };
  }, [activeUrl, proto, reloadKey]);

  if (!activeUrl) {
    return (
      <div className="h-44 rounded-xl bg-slate-900 border border-slate-800 flex flex-col items-center justify-center text-center px-4 space-y-1">
        <Icon
          icon="solar:videocamera-linear"
          width="26"
          height="26"
          className="text-slate-500"
        />
        <div className="text-xs font-medium text-slate-300">
          Belum ada URL stream / snapshot terpasang
        </div>
      </div>
    );
  }

  if (proto === "SNAPSHOT_URL") {
    if (imgError) {
      return (
        <div className="h-44 rounded-xl bg-slate-900 border border-slate-800 flex flex-col items-center justify-center text-center px-4 space-y-1">
          <Icon
            icon="solar:danger-triangle-linear"
            width="24"
            height="24"
            className="text-amber-400"
          />
          <div className="text-xs text-slate-300">
            Gagal memuat snapshot gambar
          </div>
          <div className="text-[11px] font-mono text-slate-500 truncate max-w-full">
            {activeUrl}
          </div>
        </div>
      );
    }

    return (
      <img
        src={cacheBustedUrl}
        alt="CCTV Snapshot"
        onError={() => setImgError(true)}
        className="w-full h-48 object-cover rounded-xl bg-slate-900"
      />
    );
  }

  if (proto === "HLS") {
    return (
      <div className="space-y-1.5">
        <video
          ref={videoRef}
          controls
          autoPlay
          muted
          playsInline
          className="w-full h-48 rounded-xl bg-black object-cover"
        />
        {streamError && (
          <div className="text-[11px] text-amber-400 font-mono">
            {streamError}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="h-44 rounded-xl bg-slate-900 border border-slate-800 flex flex-col items-center justify-center text-center px-4 space-y-1.5">
      <Icon
        icon="solar:videocamera-linear"
        width="26"
        height="26"
        className="text-indigo-400"
      />
      <div className="text-xs font-semibold text-slate-200">
        Protokol {proto} tersimpan
      </div>
      <div className="text-[11px] font-mono text-slate-400 break-all max-w-full">
        {activeUrl}
      </div>
      <div className="text-[10px] text-slate-500">
        Gunakan bridge HLS (.m3u8) atau SNAPSHOT_URL agar tampil langsung di browser.
      </div>
    </div>
  );
}