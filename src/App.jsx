import "./App.css";

import React, { useRef, useEffect } from "react";
import * as faceLandmarksDetection from "@tensorflow-models/face-landmarks-detection";
import * as tf from "@tensorflow/tfjs";
import Webcam from "react-webcam";
import { drawMesh } from "./utilities.js";

function App() {
  const webcamRef = useRef(null);
  const canvasRef = useRef(null);

  const runFacemesh = async () => {
    try {
      console.log("Starting to load face mesh model...");

      await tf.ready();
      console.log("TensorFlow.js ready");

      // Try BlazeFace model first for better compatibility
      const model = await faceLandmarksDetection.createDetector(
        faceLandmarksDetection.SupportedModels.MediaPipeFaceMesh,
        {
          runtime: "tfjs",
          refineLandmarks: true,
        }
      );

      console.log("Model loaded successfully:", model);

      // Wait for video to be ready
      const waitForVideo = () => {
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

      await waitForVideo();

      // Set up detection loop
      const detectFrame = async () => {
        if (!webcamRef.current || !webcamRef.current.video) return;

        await detect(model);
        requestAnimationFrame(detectFrame);
      };

      detectFrame();
    } catch (error) {
      console.error("Error loading model:", error);
      console.error("Error details:", {
        message: error.message,
        stack: error.stack,
        name: error.name,
      });
    }
  };

  const detect = async (model) => {
    if (webcamRef.current && webcamRef.current.video.readyState === 4) {
      const video = webcamRef.current.video;
      const videoWidth = video.videoWidth;
      const videoHeight = video.videoHeight;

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

        // Try detection with the canvas
        const predictions = await model.estimateFaces(tempCanvas);

        console.log("Detection results:", predictions);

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

  useEffect(() => {
    runFacemesh();
  }, []);

  return (
    <div className="App">
      <header className="App-header">
        <div style={{ position: "relative", width: 640, height: 480 }}>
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
