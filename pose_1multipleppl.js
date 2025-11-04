// Get DOM elements
const videoElement = document.getElementsByClassName('input_video')[0];
const canvasElement = document.getElementsByClassName('output_canvas')[0];
const canvasCtx = canvasElement.getContext('2d');
const spinner = document.querySelector('.loading');

spinner.ontransitionend = () => {
    spinner.style.display = 'none';
};

// MoveNet MultiPose detector
let detector;

// Pose connections for drawing skeleton
const POSE_CONNECTIONS = [
    [0, 1], [0, 2], [1, 3], [2, 4], // Face
    [5, 6], // Shoulders
    [5, 7], [7, 9], // Left arm
    [6, 8], [8, 10], // Right arm
    [5, 11], [6, 12], // Torso
    [11, 12], // Hips
    [11, 13], [13, 15], // Left leg
    [12, 14], [14, 16] // Right leg
];

// Draw keypoints
function drawKeypoints(keypoints, minConfidence = 0.3) {
    keypoints.forEach(keypoint => {
        if (keypoint.score >= minConfidence) {
            const { x, y } = keypoint;
            canvasCtx.beginPath();
            canvasCtx.arc(x, y, 5, 0, 2 * Math.PI);
            canvasCtx.fillStyle = 'cyan';
            canvasCtx.fill();
        }
    });
}

// Draw skeleton connections
function drawSkeleton(keypoints, minConfidence = 0.3) {
    POSE_CONNECTIONS.forEach(([i, j]) => {
        const kp1 = keypoints[i];
        const kp2 = keypoints[j];

        if (kp1.score >= minConfidence && kp2.score >= minConfidence) {
            canvasCtx.beginPath();
            canvasCtx.moveTo(kp1.x, kp1.y);
            canvasCtx.lineTo(kp2.x, kp2.y);
            canvasCtx.strokeStyle = 'white';
            canvasCtx.lineWidth = 2;
            canvasCtx.stroke();
        }
    });
}

// Draw vertical lines for each person's outermost points
function drawVerticalLines(poses, colors) {
    poses.forEach((pose, index) => {
        const keypoints = pose.keypoints;
        let leftmostX = Infinity;
        let rightmostX = -Infinity;

        // Find outermost points for this person
        keypoints.forEach(keypoint => {
            if (keypoint.score >= 0.3) {
                if (keypoint.x < leftmostX) leftmostX = keypoint.x;
                if (keypoint.x > rightmostX) rightmostX = keypoint.x;
            }
        });

        if (leftmostX !== Infinity && rightmostX !== -Infinity) {
            // Use different colors for different people
            const color = colors[index % colors.length];
            canvasCtx.strokeStyle = color;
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
    });
}

// Main detection loop
async function detectPoses() {
    if (!detector) return;

    try {
        const poses = await detector.estimatePoses(videoElement, {
            maxPoses: 6,
            flipHorizontal: false
        });

        // Clear canvas
        canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);

        // Draw video frame
        canvasCtx.drawImage(videoElement, 0, 0, canvasElement.width, canvasElement.height);

        if (poses.length > 0) {
            // Different colors for different people's vertical lines
            const lineColors = [
                'rgba(255, 0, 0, 0.8)',    // Red
                'rgba(0, 255, 0, 0.8)',    // Green
                'rgba(0, 0, 255, 0.8)',    // Blue
                'rgba(255, 255, 0, 0.8)',  // Yellow
                'rgba(255, 0, 255, 0.8)',  // Magenta
                'rgba(0, 255, 255, 0.8)'   // Cyan
            ];

            // Draw vertical lines for each person
            drawVerticalLines(poses, lineColors);

            // Draw skeletons and keypoints for each person
            poses.forEach(pose => {
                drawSkeleton(pose.keypoints);
                drawKeypoints(pose.keypoints);
            });
        }
    } catch (error) {
        console.error('Error in detectPoses:', error);
    }

    requestAnimationFrame(detectPoses);
}

// Setup camera
async function setupCamera() {
    console.log('Setting up camera...');

    const stream = await navigator.mediaDevices.getUserMedia({
        video: {
            width: 1280,
            height: 720,
            facingMode: 'user'
        }
    });

    videoElement.srcObject = stream;

    return new Promise((resolve) => {
        videoElement.onloadedmetadata = () => {
            videoElement.play();
            canvasElement.width = videoElement.videoWidth;
            canvasElement.height = videoElement.videoHeight;
            console.log('Camera ready:', videoElement.videoWidth, 'x', videoElement.videoHeight);
            resolve();
        };
    });
}

// Initialize the pose detector
async function initDetector() {
    console.log('Initializing detector...');

    const detectorConfig = {
        modelType: poseDetection.movenet.modelType.MULTIPOSE_LIGHTNING,
        enableTracking: true,
        trackerType: poseDetection.TrackerType.BoundingBox
    };

    detector = await poseDetection.createDetector(
        poseDetection.SupportedModels.MoveNet,
        detectorConfig
    );

    console.log('Detector initialized');
}

// Main initialization
async function main() {
    console.log('Application starting...');

    try {
        // Check if libraries are loaded
        if (typeof poseDetection === 'undefined') {
            console.error('poseDetection library not loaded!');
            alert('Error: Pose detection library failed to load. Please refresh the page.');
            return;
        }

        console.log('Libraries loaded successfully');

        // Setup camera first
        await setupCamera();

        // Initialize detector
        await initDetector();

        // Hide loading spinner
        document.body.classList.add('loaded');
        console.log('Loading complete, starting detection...');

        // Start detection loop
        detectPoses();

    } catch (error) {
        console.error('Error in main:', error);
        alert('Error: ' + error.message);
    }
}

// Start when page loads
window.addEventListener('load', function() {
    console.log('Page loaded, waiting for libraries...');

    // Wait a bit for libraries to initialize
    setTimeout(main, 1000);
});
