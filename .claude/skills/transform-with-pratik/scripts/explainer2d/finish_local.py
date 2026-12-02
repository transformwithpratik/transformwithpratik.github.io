"""Finish a reel locally with Pratik's own voice note: level the voice, mix it over the sound bed, mux.
No vidIQ credits and no upload. Final target: about -14 LUFS, peaks under -1 dBFS (house rule).
Usage: python3 finish_local.py silent.mp4 voice.m4a bed.wav out.mp4 [voice_offset_seconds]
"""
import json, re, subprocess, sys

silent, voice, bed, out = sys.argv[1:5]
offset_ms = int(float(sys.argv[5]) * 1000) if len(sys.argv) > 5 else 0

# 1) level the voice to -14.5 LUFS (two-pass loudnorm) and resample to 48 kHz stereo
meas = subprocess.run(['ffmpeg', '-hide_banner', '-i', voice, '-af', 'loudnorm=I=-14.5:TP=-1.5:LRA=11:print_format=json',
                       '-f', 'null', '-'], capture_output=True, text=True).stderr
js = json.loads(meas[meas.rindex('{'):meas.rindex('}') + 1])
af = (f"highpass=f=70,loudnorm=I=-14.5:TP=-1.5:LRA=11:measured_I={js['input_i']}:measured_TP={js['input_tp']}:"
      f"measured_LRA={js['input_lra']}:measured_thresh={js['input_thresh']}:offset={js['target_offset']}:linear=true,"
      f"aresample=48000,adelay={offset_ms}|{offset_ms}")
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', voice, '-af', af, '-ac', '2', 'voice_level.wav'], check=True)

# 2) voice over the bed, peaks limited to about -1 dBFS
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', 'voice_level.wav', '-i', bed, '-filter_complex',
                '[0:a][1:a]amix=inputs=2:duration=longest:normalize=0,alimiter=limit=0.89:level=false[a]',
                '-map', '[a]', '-ar', '48000', 'mix.wav'], check=True)

# 3) mux onto the silent render
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', silent, '-i', 'mix.wav', '-map', '0:v', '-map', '1:a', '-c:v', 'copy',
                '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-shortest', '-movflags', '+faststart', out], check=True)

# 4) report
r = subprocess.run(['ffmpeg', '-nostats', '-i', out, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
print('integrated', re.findall(r'I:\s+(-?[\d.]+) LUFS', r)[-1], 'LUFS | true peak', re.findall(r'Peak:\s+(-?[\d.]+) dBFS', r)[-1], 'dBFS')
