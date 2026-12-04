// IP cameras (DroidCam over Wi-Fi, most IP webcams): reads the camera's MJPEG stream over plain HTTP
// and keeps the newest JPEG frame for the UI to pull. The webview can't read it directly: the camera sends
// no CORS headers, so drawing it would taint the canvas and break recording, streaming and the projector.
use std::collections::HashMap;
use std::io::{Read, Write};
use std::net::{TcpStream, ToSocketAddrs};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::Duration;

struct Cam {
    frame: Mutex<Option<Vec<u8>>>, // newest frame not yet taken by the UI
    stop: AtomicBool,
}

fn cams() -> &'static Mutex<HashMap<String, Arc<Cam>>> {
    static C: OnceLock<Mutex<HashMap<String, Arc<Cam>>>> = OnceLock::new();
    C.get_or_init(Default::default)
}

const MAX_BUF: usize = 8 * 1024 * 1024; // a stream with no JPEG end marker in 8 MB is not MJPEG

fn connect(host: &str, port: u16, path: &str) -> Result<TcpStream, String> {
    let addr = (host, port).to_socket_addrs().map_err(|e| format!("Can't find {host}: {e}"))?
        .next().ok_or_else(|| format!("Can't find {host}"))?;
    let mut s = TcpStream::connect_timeout(&addr, Duration::from_secs(4))
        .map_err(|e| format!("No answer from {host}:{port} ({e}). Is the camera app open and on the same Wi-Fi?"))?;
    s.set_read_timeout(Some(Duration::from_secs(5))).ok();
    write!(s, "GET {path} HTTP/1.1\r\nHost: {host}:{port}\r\nConnection: keep-alive\r\n\r\n").map_err(|e| e.to_string())?;
    Ok(s)
}

/// Splits complete JPEGs (FF D8 … FF D9) out of `buf`, returning the newest; keeps any partial frame.
fn take_jpeg(buf: &mut Vec<u8>) -> Option<Vec<u8>> {
    let mut newest = None;
    loop {
        let Some(start) = buf.windows(2).position(|w| w == [0xFF, 0xD8]) else {
            let split = buf.last() == Some(&0xFF); // a marker may be cut between two reads
            buf.clear();
            if split { buf.push(0xFF); }
            break;
        };
        let Some(end) = buf[start + 2..].windows(2).position(|w| w == [0xFF, 0xD9]) else {
            buf.drain(..start);
            break;
        };
        let end = start + 2 + end + 2;
        newest = Some(buf[start..end].to_vec());
        buf.drain(..end);
    }
    newest
}

fn run(cam: Arc<Cam>, mut s: TcpStream, host: String, port: u16, path: String) {
    let mut buf = Vec::new();
    let mut chunk = [0u8; 64 * 1024];
    while !cam.stop.load(Ordering::Relaxed) {
        match s.read(&mut chunk) {
            Ok(n) if n > 0 => {
                buf.extend_from_slice(&chunk[..n]);
                if let Some(f) = take_jpeg(&mut buf) { *cam.frame.lock().unwrap() = Some(f); }
                if buf.len() > MAX_BUF { buf.clear(); }
            }
            // Dropped (Wi-Fi blip, phone locked): keep retrying until the camera is removed.
            _ => {
                std::thread::sleep(Duration::from_secs(1));
                if let Ok(n) = connect(&host, port, &path) { s = n; buf.clear(); }
            }
        }
    }
}

#[tauri::command]
pub async fn ipcam_start(id: String, host: String, port: u16, path: String) -> Result<(), String> {
    if !path.starts_with('/') || path.contains(['\r', '\n']) || host.contains(['\r', '\n', '/']) {
        return Err("That doesn't look like a camera address".into());
    }
    let s = connect(&host, port, &path)?;
    let cam = Arc::new(Cam { frame: Mutex::new(None), stop: AtomicBool::new(false) });
    if let Some(old) = cams().lock().unwrap().insert(id, cam.clone()) { old.stop.store(true, Ordering::Relaxed); }
    std::thread::spawn(move || run(cam, s, host, port, path));
    Ok(())
}

/// The newest frame since the last call, or empty when none arrived.
#[tauri::command]
pub async fn ipcam_frame(id: String) -> tauri::ipc::Response {
    let cam = cams().lock().unwrap().get(&id).cloned();
    tauri::ipc::Response::new(cam.and_then(|c| c.frame.lock().unwrap().take()).unwrap_or_default())
}

#[tauri::command]
pub fn ipcam_stop(id: String) {
    if let Some(c) = cams().lock().unwrap().remove(&id) { c.stop.store(true, Ordering::Relaxed); }
}

#[cfg(test)]
mod tests {
    use super::take_jpeg;
    #[test]
    fn splits_frames_and_keeps_partial() {
        let mut b = b"--x\r\nContent-Type: image/jpeg\r\n\r\n\xFF\xD8one\xFF\xD9\r\n--x\r\n\r\n\xFF\xD8two\xFF\xD9\xFF\xD8par".to_vec();
        assert_eq!(take_jpeg(&mut b).unwrap(), b"\xFF\xD8two\xFF\xD9");
        assert_eq!(b, b"\xFF\xD8par");
        assert!(take_jpeg(&mut b).is_none());
        b.extend_from_slice(b"t\xFF\xD9");
        assert_eq!(take_jpeg(&mut b).unwrap(), b"\xFF\xD8part\xFF\xD9");
    }
}
