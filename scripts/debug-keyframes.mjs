
import { AnimationExtractor } from '../src/lib/web-downloader/skill-extractor/animation-extractor.js';

const sampleCSS = `
@keyframes nco-fade-in {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

.animate-nco-fade-in {
  animation: nco-fade-in 0.5s ease forwards;
}

@keyframes nco-fade-in-up {
  from {
    opacity: 0;
    transform: translateY(20px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.animate-nco-fade-in-up {
  animation: nco-fade-in-up 0.6s ease-out forwards;
}
`;

function testKeyframeExtraction() {
  console.log('--- Running Keyframe Extraction Test ---');
  
  // The constructor expects (html, css, js)
  const extractor = new AnimationExtractor('', sampleCSS, '');
  
  const keyframesMap = extractor.extractKeyframes();
  
  console.log(`Found ${keyframesMap.size} keyframe rules.`);
  
  let pass = true;

  for (const [name, frames] of keyframesMap.entries()) {
    console.log(`\n@keyframes ${name}:`);
    if (frames.length === 0) {
      console.log('  [FAIL] Frames are empty!');
      pass = false;
    } else {
      console.log('  [SUCCESS] Frames extracted:');
      frames.forEach(frame => {
        console.log(`    ${frame.offset}%:`, JSON.stringify(frame.properties));
      });
    }
  }
  
  console.log('\n--- Test Summary ---');
  if (pass) {
    console.log('✅ All keyframes were extracted correctly.');
  } else {
    console.log('❌ Keyframe extraction failed.');
  }
}

testKeyframeExtraction();
