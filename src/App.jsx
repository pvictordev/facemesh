import "./App.css";

import React, { useRef, useEffect, useState } from "react";
import * as faceLandmarksDetection from "@tensorflow-models/face-landmarks-detection";
import * as tf from "@tensorflow/tfjs";
import Webcam from "react-webcam";
import { drawMesh } from "./utilities.js";

function App() {
  const webcamRef = useRef(null);
  const canvasRef = useRef(null);

  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [cardPosition, setCardPosition] = useState({ x: 0, y: 0 });

  // Initialize card position to center of screen
  useEffect(() => {
    const centerX = (window.innerWidth - 640) / 2;
    const centerY = (window.innerHeight - 480) / 2;
    setCardPosition({ x: centerX, y: centerY });
  }, []);

  // Mouse event handlers
  const handleMouseDown = (e) => {
    setIsDragging(true);
    setDragOffset({
      x: e.clientX - cardPosition.x,
      y: e.clientY - cardPosition.y,
    });
  };

  const handleMouseMove = (e) => {
    if (isDragging) {
      let newX = e.clientX - dragOffset.x;
      let newY = e.clientY - dragOffset.y;

      // Constrain to window boundaries
      newX = Math.max(0, Math.min(newX, window.innerWidth - 640));
      newY = Math.max(0, Math.min(newY, window.innerHeight - 480));

      setCardPosition({ x: newX, y: newY });
    }
  };

  const handleMouseUp = () => setIsDragging(false);

  // Touch event handlers
  const handleTouchStart = (e) => {
    const touch = e.touches[0];
    setIsDragging(true);
    setDragOffset({
      x: touch.clientX - cardPosition.x,
      y: touch.clientY - cardPosition.y,
    });
  };

  const handleTouchMove = (e) => {
    if (isDragging) {
      const touch = e.touches[0];
      let newX = touch.clientX - dragOffset.x;
      let newY = touch.clientY - dragOffset.y;

      // Constrain to window boundaries
      newX = Math.max(0, Math.min(newX, window.innerWidth - 640));
      newY = Math.max(0, Math.min(newY, window.innerHeight - 480));

      setCardPosition({ x: newX, y: newY });
    }
  };

  const handleTouchEnd = () => setIsDragging(false);

  // Add global event listeners for drag functionality
  useEffect(() => {
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    window.addEventListener("touchmove", handleTouchMove);
    window.addEventListener("touchend", handleTouchEnd);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      window.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("touchend", handleTouchEnd);
    };
  });

  const initializeFaceMesh = async () => {
    try {
      console.log("Starting to load face mesh model...");

      await tf.ready();
      console.log("TensorFlow.js ready");

      // Load MediaPipe Face Mesh model
      const model = await faceLandmarksDetection.createDetector(
        faceLandmarksDetection.SupportedModels.MediaPipeFaceMesh,
        {
          runtime: "tfjs",
          refineLandmarks: true,
        }
      );

      console.log("Model loaded successfully:", model);

      // Wait for video to be ready
      await waitForVideoReady();

      // Start detection loop
      const detectionLoop = async () => {
        if (!webcamRef.current || !webcamRef.current.video) return;

        await detectFaces(model);
        requestAnimationFrame(detectionLoop);
      };

      detectionLoop();
    } catch (error) {
      console.error("Error loading model:", error);
      console.error("Error details:", {
        message: error.message,
        stack: error.stack,
        name: error.name,
      });
    }
  };

  // Wait for video element to be ready
  const waitForVideoReady = () => {
    return new Promise((resolve) => {
      const checkVideo = () => {
        if (
          webcamRef.current &&
          webcamRef.current.video &&
          webcamRef.current.video.readyState === 4
        ) {
          console.log("Video is ready!");
          resolve();
        } else {
          console.log(
            "Waiting for video...",
            webcamRef.current?.video?.readyState
          );
          setTimeout(checkVideo, 100);
        }
      };
      checkVideo();
    });
  };

  // Detect faces and draw mesh
  const detectFaces = async (model) => {
    if (webcamRef.current && webcamRef.current.video.readyState === 4) {
      const video = webcamRef.current.video;
      const videoWidth = video.videoWidth;
      const videoHeight = video.videoHeight;

      // Initialize canvas if not already done
      if (!canvasRef.current._initialized) {
        canvasRef.current.width = videoWidth;
        canvasRef.current.height = videoHeight;
        canvasRef.current._initialized = true;
        console.log(
          "Initialized canvas with dimensions:",
          videoWidth,
          "x",
          videoHeight
        );
      }

      try {
        console.log("Attempting face detection...");
        console.log("Video dimensions:", videoWidth, "x", videoHeight);

        const tempCanvas = document.createElement("canvas");
        tempCanvas.width = videoWidth;
        tempCanvas.height = videoHeight;
        const tempCtx = tempCanvas.getContext("2d");
        tempCtx.drawImage(video, 0, 0, videoWidth, videoHeight);

        // Detect faces
        const predictions = await model.estimateFaces(tempCanvas);

        console.log("Detection results:", predictions);

        // Clear canvas and draw mesh
        const ctx = canvasRef.current.getContext("2d");
        ctx.clearRect(0, 0, videoWidth, videoHeight);
        console.log("Canvas context obtained:", ctx);
        console.log("Canvas element:", canvasRef.current);

        if (predictions.length > 0) {
          console.log("Drawing mesh for", predictions.length, "faces");
          console.log("First prediction:", predictions[0]);
          try {
            drawMesh(predictions, ctx);
            console.log("drawMesh completed successfully");
          } catch (drawError) {
            console.error("Error in drawMesh:", drawError);
          }
        } else {
          console.log("No faces detected");
        }
      } catch (detectionError) {
        console.error("Error during face detection:", detectionError);
      }
    } else {
      console.log(
        "Video not ready. Ready state:",
        webcamRef.current?.video?.readyState
      );
    }
  };

  // Start face mesh detection on component mount
  useEffect(() => {
    initializeFaceMesh();
  }, []);

  return (
    <div className="app">
      <header className="app-header">
        <div
          className="facemesh-card"
          style={{
            position: "absolute",
            left: cardPosition.x,
            top: cardPosition.y,
            width: 640,
            height: 480,
            cursor: isDragging ? "grabbing" : "grab",
            zIndex: 10,
          }}
          onMouseDown={handleMouseDown}
          onTouchStart={handleTouchStart}
        >
          <Webcam
            ref={webcamRef}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: 640,
              height: 480,
              zIndex: 1,
            }}
            videoConstraints={{
              width: 640,
              height: 480,
              facingMode: "user",
            }}
            mirrored={true}
          />
          <canvas
            ref={canvasRef}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: 640,
              height: 480,
              zIndex: 2,
              pointerEvents: "none",
            }}
          />
        </div>
      </header>
    </div>
  );
}

export default App;
