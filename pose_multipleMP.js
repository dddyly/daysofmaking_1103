// ⬇️ 1. FIRST: Import MediaPipe at the very top
import { PoseLandmarker, FilesetResolver, DrawingUtils } from 
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";

// ⬇️ 2. SECOND: Get DOM elements
const videoElement = document.querySelector('.input_video');
const canvasElement = document.querySelector('.output_canvas');
const canvasCtx = canvasElement.getContext('2d');

// ⬇️ 3. THIRD: Declare variables
let poseLandmarker;
let drawingUtils;
let webcamRunning = false;

// ⬇️ 4. FOURTH: Initialize function
async function initializePoseLandmarker() {
    // Load the vision tasks
    const vision = await FilesetResolver.forVisionTasks(
        "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
    );

    // Create the pose landmarker with YOUR SETTINGS HERE ⬇️
    poseLandmarker = await PoseLandmarker.createFromOptions(vision, {
        baseOptions: {
            modelAssetPath: `https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_heavy/float16/1/pose_landmarker_heavy.task`,
            delegate: "GPU"
        },
        runningMode: "VIDEO",
        numPoses: 4,  // ⬅️ SET NUMBER OF PEOPLE HERE
        minPoseDetectionConfidence: 0.5,
        minPosePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5
    });

    drawingUtils = new DrawingUtils(canvasCtx);
    console.log('PoseLandmarker initialized');
}

// ⬇️ 5. FIFTH: Camera setup
async function setupCamera() {
    const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 1280, height: 720, facingMode: 'user' }
    });
    
    videoElement.srcObject = stream;
    
    return new Promise((resolve) => {
        videoElement.onloadedmetadata = () => {
            videoElement.play();
            canvasElement.width = videoElement.videoWidth;
            canvasElement.height = videoElement.videoHeight;
            resolve();
        };
    });
}

// ⬇️ 6. SIXTH: Detection loop
async function detectPoses() {
    if (!webcamRunning) return;

    const startTimeMs = performance.now();
    const results = poseLandmarker.detectForVideo(videoElement, startTimeMs);

    // Clear and draw
    canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);

    // Save canvas state and flip horizontally
    canvasCtx.save();
    canvasCtx.scale(-1, 1);
    canvasCtx.translate(-canvasElement.width, 0);

    canvasCtx.drawImage(videoElement, 0, 0, canvasElement.width, canvasElement.height);

    // Draw each person
    if (results.landmarks) {
        results.landmarks.forEach((landmarks) => {
            // Draw vertical lines for outermost points
            let leftmostX = Infinity;
            let rightmostX = -Infinity;

            landmarks.forEach(landmark => {
                const x = landmark.x * canvasElement.width;
                if (x < leftmostX) leftmostX = x;
                if (x > rightmostX) rightmostX = x;
            });

            if (leftmostX !== Infinity && rightmostX !== -Infinity) {
                // Fill the space between the lines with pink
                canvasCtx.fillStyle = 'rgba(255, 192, 203, 0.95)'; // Pink with 95% opacity
                canvasCtx.fillRect(leftmostX, 0, rightmostX - leftmostX, canvasElement.height);

                // Draw the vertical lines on top
                canvasCtx.strokeStyle = 'rgba(255, 0, 0, 0.8)';
                canvasCtx.lineWidth = 3;

                // Left line
                canvasCtx.beginPath();
                canvasCtx.moveTo(leftmostX, 0);
                canvasCtx.lineTo(leftmostX, canvasElement.height);
                canvasCtx.stroke();

                // Right line
                canvasCtx.beginPath();
                canvasCtx.moveTo(rightmostX, 0);
                canvasCtx.lineTo(rightmostX, canvasElement.height);
                canvasCtx.stroke();
            }

            // Draw pose skeleton and landmarks
            drawingUtils.drawConnectors(landmarks, PoseLandmarker.POSE_CONNECTIONS);
            drawingUtils.drawLandmarks(landmarks);
        });
    }

    // Restore canvas state
    canvasCtx.restore();

    requestAnimationFrame(detectPoses);
}

// ⬇️ 7. SEVENTH: Main function - THE PROPER ORDER!
async function main() {
    try {
        // Order matters! Do these in sequence:
        await initializePoseLandmarker();  // 1. Load model first
        await setupCamera();               // 2. Setup camera second

        // Hide loading spinner
        document.body.classList.add('loaded');

        webcamRunning = true;
        detectPoses();                     // 3. Start detection last
    } catch (error) {
        console.error('Error:', error);
    }
}

// ⬇️ 8. FINALLY: Start everything when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', main);
} else {
    main();
}