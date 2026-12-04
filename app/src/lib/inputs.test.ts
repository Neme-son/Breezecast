import { describe, expect, it } from 'vitest';
import { cameraAddress } from './inputs';

describe('cameraAddress', () => {
  it('bare IP uses DroidCam port and path', () => expect(cameraAddress(' 192.168.1.20 ')).toEqual({ host: '192.168.1.20', port: 4747, path: '/video' }));
  it('IP with port', () => expect(cameraAddress('192.168.1.20:8080')).toEqual({ host: '192.168.1.20', port: 8080, path: '/video' }));
  it('full URL keeps its path', () => expect(cameraAddress('http://cam.local/mjpg/video.mjpg?x=1')).toEqual({ host: 'cam.local', port: 80, path: '/mjpg/video.mjpg?x=1' }));
  it('refuses https', () => expect(() => cameraAddress('https://x')).toThrow());
});
