import { spawn } from 'child_process';
const isWindows = process.platform === 'win32';
const FFPROBE_PATH = isWindows ? 'C:\ffmpeg\bin\ffprobe.exe' : 'ffprobe';
console.log('Testing path:', FFPROBE_PATH);
const ffprobe = spawn(FFPROBE_PATH, ['-version']);
ffprobe.on('error', (err:any) => console.log('ERROR:', err.message));
ffprobe.stdout.on('data', (data:any) => console.log('SUCCESS'));
setTimeout(() => process.exit(0), 2000);
