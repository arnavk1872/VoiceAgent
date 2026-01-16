/**
 * Script to generate audio file from agent script
 * 
 * This script uses the built-in macOS 'say' command to generate audio.
 * Alternative: Use online TTS services or libraries like:
 * - Google Cloud Text-to-Speech
 * - Amazon Polly
 * - Azure Cognitive Services
 * 
 * For macOS:
 * node scripts/generate-audio.js
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const audioDir = path.join(__dirname, '../audio');
const outputFile = path.join(audioDir, 'agent_call.mp3');

// Agent script template (will be filled with actual appointment time at runtime)
const agentScript = `Hello, this is an automated call from ThinkDTM regarding your upcoming appointment.
You have an appointment scheduled on January 20th at 3 PM.
If you would like to confirm this appointment, press 1.
If you would like to reschedule, press 2.`;

// Ensure audio directory exists
if (!fs.existsSync(audioDir)) {
  fs.mkdirSync(audioDir, { recursive: true });
}

console.log('Generating audio file...');
console.log('Script:', agentScript);

try {
  // macOS 'say' command - generates AIFF, then convert to MP3 if ffmpeg is available
  const tempFile = path.join(audioDir, 'temp.aiff');
  
  // Generate AIFF using macOS say command
  execSync(`say "${agentScript.replace(/"/g, '\\"')}" -o "${tempFile}"`, {
    stdio: 'inherit'
  });

  // Try to convert to MP3 using ffmpeg if available
  try {
    execSync(`ffmpeg -i "${tempFile}" -acodec libmp3lame "${outputFile}" -y`, {
      stdio: 'inherit'
    });
    fs.unlinkSync(tempFile);
    console.log(`\n✅ Audio file generated: ${outputFile}`);
  } catch (ffmpegError) {
    // If ffmpeg is not available, keep the AIFF file
    const aiffOutput = path.join(audioDir, 'agent_call.aiff');
    fs.renameSync(tempFile, aiffOutput);
    console.log(`\n✅ Audio file generated (AIFF format): ${aiffOutput}`);
    console.log('   Note: Install ffmpeg to generate MP3 format');
  }
} catch (error) {
  console.error('Error generating audio:', error.message);
  console.log('\nAlternative: Use an online TTS service or manually create the audio file.');
  console.log('Place it at:', outputFile);
  process.exit(1);
}

