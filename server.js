const express = require('express');
const multer = require('multer');
const cors = require('cors');
const { exec } = require('child_process');
const path = require('path');
const fs = require('fs');

const app = express();
app.use(cors());
app.use(express.json());

// Store uploaded files in "uploads" folder
const upload = multer({ dest: 'uploads/' });

// 🧠 Route: Separate voice from music
app.post('/remove-music', upload.single('audio'), (req, res) => {
  if (!req.file) return res.status(400).send('No file uploaded');

  const inputPath = req.file.path;
  const outputDir = path.join(__dirname, 'output');
  const outputSubDir = path.join(outputDir, path.parse(inputPath).name);
  const outputPath = path.join(outputSubDir, 'vocals.wav');

  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir);

  console.log(`🎵 Processing file: ${inputPath}`);

  // Run spleeter command
  const cmd = `python -m spleeter separate -p spleeter:2stems -o output ${inputPath}`;
  exec(cmd, (error, stdout, stderr) => {
    if (error) {
      console.error('❌ Spleeter error:', stderr || error);
      return res.status(500).send('Processing error. Check backend logs.');
    }

    console.log('✅ Spleeter finished separating audio.');

    // ⏳ Wait until Spleeter finishes writing the file
    const checkInterval = setInterval(() => {
      if (fs.existsSync(outputPath)) {
        clearInterval(checkInterval);
        console.log('🎤 Vocals file ready:', outputPath);

        // Send file to client
        res.download(outputPath, 'voice_only.wav', (err) => {
          if (err) console.error('⚠️ Download error:', err);

          // 🧹 Cleanup
          try {
            fs.unlinkSync(inputPath);
            fs.rmSync(outputSubDir, { recursive: true, force: true });
          } catch (cleanupError) {
            console.error('Cleanup error:', cleanupError);
          }
        });
      }
    }, 1000);
  });
});

// 🖥️ Default route
app.get('/', (req, res) => {
  res.send('🎧 CleanVoiceAI backend is running — use /remove-music to process files.');
});

// 🚀 Start the server
const PORT = 5000;
app.listen(PORT, () =>
  console.log(`✅ CleanVoiceAI backend running at http://localhost:${PORT}`)
);
