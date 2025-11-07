import React, { useState, useCallback, useRef, useEffect } from 'react';
import { generateThumbnail, editThumbnail } from './services/geminiService';
import {
  SignedIn,
  SignedOut,
  SignInButton,
  SignUpButton,
  UserButton,
} from '@clerk/clerk-react';

// --- Helper Components ---

interface IconProps {
  className?: string;
}

const SparklesIcon: React.FC<IconProps> = ({ className }) => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904 9 18.75l-.813-2.846a4.5 4.5 0 0 0-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 0 0 3.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 0 0 3.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 0 0-3.09 3.09ZM18.259 8.715 18 9.75l-.259-1.035a3.375 3.375 0 0 0-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 0 0 2.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 0 0 2.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 0 0-2.456 2.456Z" />
  </svg>
);

const PhotoIcon: React.FC<IconProps> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
    </svg>
);

const PencilIcon: React.FC<IconProps> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className={className}>
        <path strokeLinecap="round" strokeLinejoin="round" d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0 1 15.75 21H5.25A2.25 2.25 0 0 1 3 18.75V8.25A2.25 2.25 0 0 1 5.25 6H10" />
    </svg>
);

const Spinner: React.FC = () => (
    <div className="flex justify-center items-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-400"></div>
    </div>
);


const App: React.FC = () => {
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [imagePreview, setImagePreview] = useState<string | null>(null);
    const [aspectRatio, setAspectRatio] = useState<string>('16:9');
    const [selectedStyle, setSelectedStyle] = useState<string>('');
    const [selectedExpression, setSelectedExpression] = useState<string>('');
    const [characterAction, setCharacterAction] = useState<string>('');
    const [backgroundDescription, setBackgroundDescription] = useState<string>('');
    const [textStyle, setTextStyle] = useState<string>('');
    const [thumbnailText, setThumbnailText] = useState<string>('');
    const [generatedImage, setGeneratedImage] = useState<string | null>(null);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    
    // State for editing feature
    const [isEditing, setIsEditing] = useState<boolean>(false);
    const [editPrompt, setEditPrompt] = useState<string>('');
    const [isEditingLoading, setIsEditingLoading] = useState<boolean>(false);
    const [isDrawing, setIsDrawing] = useState<boolean>(false);
    const [brushSize, setBrushSize] = useState<number>(30);
    const [hasDrawing, setHasDrawing] = useState<boolean>(false);
    const imageContainerRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const lastPos = useRef<{ x: number; y: number } | null>(null);


    const ASPECT_RATIOS = [
        { name: "YouTube Thumbnail (16:9)", value: "16:9" },
        { name: "Instagram Post (1:1)", value: "1:1" },
        { name: "Instagram/Facebook Story (9:16)", value: "9:16" },
        { name: "Facebook Post (4:5)", value: "4:5" },
    ];
    const THUMBNAIL_STYLES = ["Gaming", "Tech", "Vlog", "Minimalist", "Neon", "Cinematic"];
    const FACE_EXPRESSIONS = ["Happy", "Shocked", "Serious", "Excited", "Angry", "Thinking", "Focus", "Meditative"];
    const TEXT_STYLES = ["Bold & Punchy", "Elegant & Thin", "Neon Glow", "3D Blocky", "Comic Book"];

    const handleImageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            setImageFile(file);
            const reader = new FileReader();
            reader.onloadend = () => {
                setImagePreview(reader.result as string);
            };
            reader.readAsDataURL(file);
        }
    };

    const handleSubmit = useCallback(async (event: React.FormEvent) => {
        event.preventDefault();
        if (!imageFile || !aspectRatio || !selectedStyle || !selectedExpression || !characterAction || !backgroundDescription || !textStyle || !thumbnailText) {
            setError('Please complete all fields to generate a thumbnail.');
            return;
        }

        setIsLoading(true);
        setError(null);
        setGeneratedImage(null);
        setIsEditing(false);

        try {
            const result = await generateThumbnail(
                imageFile,
                aspectRatio, 
                selectedStyle, 
                selectedExpression, 
                characterAction, 
                backgroundDescription,
                textStyle,
                thumbnailText
            );
            setGeneratedImage(`data:image/png;base64,${result}`);
        } catch (err) {
            console.error(err);
            setError(err instanceof Error ? err.message : 'An unknown error occurred.');
        } finally {
            setIsLoading(false);
        }
    }, [imageFile, aspectRatio, selectedStyle, selectedExpression, characterAction, backgroundDescription, textStyle, thumbnailText]);

    // --- Editing Feature Handlers ---

    useEffect(() => {
        if (!isEditing || !canvasRef.current || !imageContainerRef.current) return;
    
        const canvas = canvasRef.current;
        const container = imageContainerRef.current;
        const img = container.querySelector('img');
    
        if (!img) return;
    
        const resizeCanvas = () => {
            canvas.width = img.clientWidth;
            canvas.height = img.clientHeight;
        };
    
        const observer = new ResizeObserver(resizeCanvas);
        observer.observe(img);
    
        resizeCanvas(); // Initial size
    
        return () => {
            observer.disconnect();
        };
    }, [isEditing, generatedImage]);
    

    const getMousePos = (e: React.MouseEvent<HTMLDivElement>): { x: number; y: number } | null => {
        if (!canvasRef.current) return null;
        const rect = canvasRef.current.getBoundingClientRect();
        return {
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
        };
    };

    const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
        if (!isEditing) return;
        setIsDrawing(true);
        lastPos.current = getMousePos(e);
    };

    const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
        if (!isDrawing || !canvasRef.current || !lastPos.current) return;
        
        const pos = getMousePos(e);
        if (!pos) return;

        const ctx = canvasRef.current.getContext('2d');
        if (!ctx) return;
        
        ctx.beginPath();
        ctx.moveTo(lastPos.current.x, lastPos.current.y);
        ctx.lineTo(pos.x, pos.y);
        ctx.strokeStyle = 'rgba(74, 222, 128, 0.7)'; // a visible green color
        ctx.lineWidth = brushSize;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
        
        lastPos.current = pos;
        if (!hasDrawing) setHasDrawing(true);
    };

    const handleMouseUp = () => {
        setIsDrawing(false);
        lastPos.current = null;
    };
    
    const handleClearCanvas = () => {
        if (!canvasRef.current) return;
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        ctx?.clearRect(0, 0, canvas.width, canvas.height);
        setHasDrawing(false);
    };

    const createMaskFromCanvas = async (originalImageSrc: string): Promise<string> => {
        return new Promise((resolve, reject) => {
            const drawingCanvas = canvasRef.current;
            if (!drawingCanvas) return reject(new Error("Drawing canvas not found."));

            const img = new Image();
            img.onload = () => {
                const maskCanvas = document.createElement('canvas');
                maskCanvas.width = img.naturalWidth;
                maskCanvas.height = img.naturalHeight;
                const maskCtx = maskCanvas.getContext('2d');
                if (!maskCtx) return reject(new Error("Could not create mask context."));

                // Fill with black
                maskCtx.fillStyle = 'black';
                maskCtx.fillRect(0, 0, maskCanvas.width, maskCanvas.height);
                
                // Draw the user's drawing scaled up to the natural image size
                maskCtx.drawImage(drawingCanvas, 0, 0, maskCanvas.width, maskCanvas.height);

                // Process the image data to make it a pure black and white mask
                const imageData = maskCtx.getImageData(0, 0, maskCanvas.width, maskCanvas.height);
                const data = imageData.data;
                for (let i = 0; i < data.length; i += 4) {
                    // Check the alpha channel, if something was drawn, make it white
                    if (data[i + 3] > 0) {
                        data[i] = 255;
                        data[i + 1] = 255;
                        data[i + 2] = 255;
                        data[i + 3] = 255; // Make it fully opaque
                    }
                }
                maskCtx.putImageData(imageData, 0, 0);
                
                resolve(maskCanvas.toDataURL('image/png').split(',')[1]);
            };
            img.onerror = () => reject(new Error("Failed to load original image for masking."));
            img.src = originalImageSrc;
        });
    };

    const handleApplyEdit = async () => {
        if (!generatedImage || !hasDrawing || !editPrompt) {
            setError('Please paint an area and provide an edit prompt.');
            return;
        }

        setIsEditingLoading(true);
        setError(null);

        try {
            const baseImage = generatedImage.split(',')[1];
            const maskImage = await createMaskFromCanvas(generatedImage);
            
            if (!maskImage) throw new Error("Could not create mask from selection.");

            const result = await editThumbnail(baseImage, maskImage, editPrompt);
            
            setGeneratedImage(`data:image/png;base64,${result}`);
            handleClearCanvas();
            setIsEditing(false);
            setEditPrompt('');
        } catch (err) {
            console.error(err);
            setError(err instanceof Error ? err.message : 'An unknown error occurred during edit.');
        } finally {
            setIsEditingLoading(false);
        }
    };


    return (
      <>
        <SignedOut>
          <div className="min-h-screen bg-gray-900 text-gray-100 flex flex-col items-center p-4 sm:p-6 md:p-8">
            <div className="w-full max-w-6xl mx-auto text-center">
              <h2 className="text-3xl font-bold mb-4">Please sign in to use the app</h2>
              <SignInButton mode="modal">
                <button className="py-2 px-6 bg-purple-600 hover:bg-purple-700 text-white font-semibold rounded-lg shadow-md transition-all duration-200 transform hover:scale-105">
                  Sign In
                </button>
              </SignInButton>
              <SignUpButton mode="modal" className="ml-4">
                <button className="py-2 px-6 bg-pink-600 hover:bg-pink-700 text-white font-semibold rounded-lg shadow-md transition-all duration-200 transform hover:scale-105">
                  Sign Up
                </button>
              </SignUpButton>
            </div>
          </div>
        </SignedOut>
        <SignedIn>
          <div className="min-h-screen bg-gray-900 text-gray-100 flex flex-col items-center p-4 sm:p-6 md:p-8">
            <div className="w-full max-w-6xl mx-auto">
              <header className="text-center mb-8 md:mb-12 flex justify-between items-center">
                <h1 className="text-4xl sm:text-5xl md:text-6xl font-black tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-500 flex items-center justify-center gap-3">
                  <SparklesIcon className="w-10 h-10" />
                  AI Thumbnail Genius
                </h1>
                <UserButton />
              </header>

              <main className="grid grid-cols-1 lg:grid-cols-2 gap-8 md:gap-12">
                {/* --- Input Form Section --- */}
                <div className="bg-gray-800/50 p-6 md:p-8 rounded-2xl border border-gray-700 shadow-2xl shadow-purple-900/10">
                  <form onSubmit={handleSubmit} className="space-y-6">
                    <div>
                      <label htmlFor="image-upload" className="block text-sm font-medium text-gray-300 mb-2">1. Upload Your Photo</label>
                      <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-gray-600 border-dashed rounded-md transition-colors duration-200 hover:border-purple-400">
                        <div className="space-y-1 text-center">
                          {imagePreview ? (
                            <img src={imagePreview} alt="Preview" className="mx-auto h-24 w-24 object-cover rounded-md" />
                          ) : (
                            <PhotoIcon className="mx-auto h-12 w-12 text-gray-500" />
                          )}
                          <div className="flex text-sm text-gray-500">
                            <label htmlFor="image-upload" className="relative cursor-pointer bg-gray-800 rounded-md font-medium text-purple-400 hover:text-purple-300 focus-within:outline-none focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-offset-gray-900 focus-within:ring-purple-500 p-1">
                              <span>Upload a file</span>
                              <input id="image-upload" name="image-upload" type="file" className="sr-only" accept="image/png, image/jpeg" onChange={handleImageChange} />
                            </label>
                            <p className="pl-1">or drag and drop</p>
                          </div>
                          <p className="text-xs text-gray-600">PNG, JPG up to 10MB</p>
                        </div>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="aspect-ratio-select" className="block text-sm font-medium text-gray-300">2. Select Size</label>
                      <select
                        id="aspect-ratio-select"
                        value={aspectRatio}
                        onChange={(e) => setAspectRatio(e.target.value)}
                        className="mt-2 block w-full bg-gray-900/70 border-gray-700 rounded-md shadow-sm focus:ring-purple-500 focus:border-purple-500 sm:text-sm text-white"
                      >
                        {ASPECT_RATIOS.map(ratio => (
                          <option key={ratio.value} value={ratio.value}>{ratio.name}</option>
                        ))}
                      </select>
                    </div>
                    
                    <div>
                      <label htmlFor="style-select" className="block text-sm font-medium text-gray-300">3. Select Style</label>
                      <select
                        id="style-select"
                        value={selectedStyle}
                        onChange={(e) => setSelectedStyle(e.target.value)}
                        className={`mt-2 block w-full bg-gray-900/70 border-gray-700 rounded-md shadow-sm focus:ring-purple-500 focus:border-purple-500 sm:text-sm ${selectedStyle ? 'text-white' : 'text-gray-400'}`}
                      >
                        <option value="" disabled>Choose a style...</option>
                        {THUMBNAIL_STYLES.map(style => (
                          <option key={style} value={style}>{style}</option>
                        ))}
                      </select>
                    </div>
                    
                    <div>
                      <label htmlFor="expression-select" className="block text-sm font-medium text-gray-300">4. Select Face Expression</label>
                      <select
                        id="expression-select"
                        value={selectedExpression}
                        onChange={(e) => setSelectedExpression(e.target.value)}
                        className={`mt-2 block w-full bg-gray-900/70 border-gray-700 rounded-md shadow-sm focus:ring-purple-500 focus:border-purple-500 sm:text-sm ${selectedExpression ? 'text-white' : 'text-gray-400'}`}
                      >
                        <option value="" disabled>Choose an expression...</option>
                        {FACE_EXPRESSIONS.map(expression => (
                          <option key={expression} value={expression}>{expression}</option>
                        ))}
                      </select>
                    </div>
                    
                    <div>
                      <label htmlFor="character-action" className="block text-sm font-medium text-gray-300">5. Character Action</label>
                      <input
                        type="text"
                        id="character-action"
                        className="mt-2 block w-full bg-gray-900/70 border-gray-700 rounded-md shadow-sm focus:ring-purple-500 focus:border-purple-500 sm:text-sm placeholder-gray-500"
                        placeholder="e.g., 'holding a glowing orb', 'pointing at the text'"
                        value={characterAction}
                        onChange={(e) => setCharacterAction(e.target.value)}
                      />
                    </div>

                    <div>
                      <label htmlFor="background-desc" className="block text-sm font-medium text-gray-300">6. Background Description</label>
                      <input
                        type="text"
                        id="background-desc"
                        className="mt-2 block w-full bg-gray-900/70 border-gray-700 rounded-md shadow-sm focus:ring-purple-500 focus:border-purple-500 sm:text-sm placeholder-gray-500"
                        placeholder="e.g., 'a futuristic cityscape at night'"
                        value={backgroundDescription}
                        onChange={(e) => setBackgroundDescription(e.target.value)}
                      />
                    </div>

                    <div>
                      <label htmlFor="text-style-select" className="block text-sm font-medium text-gray-300">7. Text Style</label>
                      <select
                        id="text-style-select"
                        value={textStyle}
                        onChange={(e) => setTextStyle(e.target.value)}
                        className={`mt-2 block w-full bg-gray-900/70 border-gray-700 rounded-md shadow-sm focus:ring-purple-500 focus:border-purple-500 sm:text-sm ${textStyle ? 'text-white' : 'text-gray-400'}`}
                      >
                        <option value="" disabled>Choose a text style...</option>
                        {TEXT_STYLES.map(style => (
                          <option key={style} value={style}>{style}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="thumbnail-text" className="block text-sm font-medium text-gray-300">8. Text on Thumbnail</label>
                      <input
                        type="text"
                        id="thumbnail-text"
                        className="mt-2 block w-full bg-gray-900/70 border-gray-700 rounded-md shadow-sm focus:ring-purple-500 focus:border-purple-500 sm:text-sm placeholder-gray-500"
                        placeholder="e.g., 'I CAN'T BELIEVE THIS!', 'React Tutorial 2024'"
                        value={thumbnailText}
                        onChange={(e) => setThumbnailText(e.target.value)}
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={isLoading || !imageFile || !aspectRatio || !selectedStyle || !selectedExpression || !characterAction || !backgroundDescription || !textStyle || !thumbnailText}
                      className="w-full flex justify-center items-center gap-2 py-3 px-4 border border-transparent rounded-md shadow-lg text-sm font-medium text-white bg-purple-600 hover:bg-purple-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-purple-500 focus:ring-offset-gray-900 disabled:bg-gray-600 disabled:cursor-not-allowed transition-all duration-200 transform hover:scale-105"
                    >
                      {isLoading ? (
                        <>
                          <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                          Generating...
                        </>
                      ) : (
                        <>
                          <SparklesIcon className="w-5 h-5" />
                          Generate Thumbnail
                        </>
                      )}
                    </button>
                  </form>
                </div>

                {/* --- Output Section --- */}
                <div className="bg-gray-800/50 p-6 md:p-8 rounded-2xl border border-gray-700 flex flex-col justify-center items-center min-h-[300px] lg:min-h-full">
                  <div className="w-full h-full flex flex-col justify-center items-center">
                    {isLoading && (
                      <div className="text-center">
                        <Spinner />
                        <p className="mt-4 text-gray-400">The AI is thinking... this might take a moment.</p>
                      </div>
                    )}
                    {error && <p className="text-red-400 text-center">{error}</p>}
                    
                    {!isLoading && !generatedImage && !error && (
                      <div className="text-center text-gray-500">
                        <SparklesIcon className="mx-auto h-16 w-16" />
                        <p className="mt-2 text-lg">Your generated thumbnail will appear here.</p>
                      </div>
                    )}

                    {generatedImage && (
                      <div className="w-full text-center">
                        <h2 className="text-2xl font-bold mb-4">
                          {isEditing ? 'Editing Mode' : 'Your Masterpiece!'}
                        </h2>
                        <div 
                          ref={imageContainerRef}
                          className="relative w-full max-w-lg mx-auto"
                          style={{ aspectRatio: aspectRatio.replace(':', ' / ')}}
                          onMouseDown={handleMouseDown}
                          onMouseMove={handleMouseMove}
                          onMouseUp={handleMouseUp}
                          onMouseLeave={handleMouseUp}
                        >
                          <img 
                            src={generatedImage} 
                            alt="Generated thumbnail" 
                            className="rounded-lg shadow-2xl shadow-pink-900/20 w-full h-full object-cover select-none"
                          />
                          {isEditing && (
                            <canvas
                              ref={canvasRef}
                              className="absolute top-0 left-0 w-full h-full cursor-crosshair"
                            />
                          )}
                          {isEditing && !hasDrawing && (
                            <div className="absolute inset-0 bg-black/50 rounded-lg pointer-events-none flex items-center justify-center">
                              <p className="text-white text-lg font-semibold bg-black/50 px-4 py-2 rounded-md">Paint over the area to edit</p>
                            </div>
                          )}
                          {isEditingLoading && (
                            <div className="absolute inset-0 bg-gray-800/80 flex flex-col justify-center items-center rounded-lg">
                              <Spinner />
                              <p className="mt-4 text-gray-300">Applying your edits...</p>
                            </div>
                          )}
                        </div>
                        
                        <div className="mt-6">
                          {isEditing ? (
                            <div className="max-w-lg mx-auto space-y-4">
                              <div className="space-y-2">
                                <label htmlFor="brush-size" className="block text-sm font-medium text-gray-300">Brush Size: {brushSize}px</label>
                                <input
                                  type="range"
                                  id="brush-size"
                                  min="5"
                                  max="100"
                                  value={brushSize}
                                  onChange={(e) => setBrushSize(Number(e.target.value))}
                                  className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer"
                                />
                              </div>
                              <div>
                                <label htmlFor="edit-prompt" className="sr-only">Edit Instruction</label>
                                <input
                                  type="text"
                                  id="edit-prompt"
                                  className="block w-full bg-gray-900/70 border-gray-700 rounded-md shadow-sm focus:ring-purple-500 focus:border-purple-500 sm:text-sm placeholder-gray-500 text-center"
                                  placeholder="e.g., 'add a birthday hat', 'make this area explode'"
                                  value={editPrompt}
                                  onChange={(e) => setEditPrompt(e.target.value)}
                                />
                              </div>
                              <div className="flex justify-center gap-4">
                                <button
                                  onClick={() => { setIsEditing(false); handleClearCanvas(); }}
                                  className="py-2 px-6 bg-gray-600 hover:bg-gray-700 text-white font-semibold rounded-lg shadow-md transition-all duration-200 transform hover:scale-105"
                                >
                                  Cancel
                                </button>
                                <button onClick={handleClearCanvas} className="py-2 px-6 bg-yellow-600 hover:bg-yellow-700 text-white font-semibold rounded-lg shadow-md transition-all duration-200 transform hover:scale-105">
                                  Clear
                                </button>
                                <button
                                  onClick={handleApplyEdit}
                                  disabled={!hasDrawing || !editPrompt || isEditingLoading}
                                  className="flex items-center gap-2 py-2 px-6 bg-purple-600 hover:bg-purple-700 text-white font-semibold rounded-lg shadow-md disabled:bg-gray-500 disabled:cursor-not-allowed transition-all duration-200 transform hover:scale-105"
                                >
                                  <SparklesIcon className="w-5 h-5" />
                                  Apply Edit
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex justify-center items-center gap-4">
                              <a
                                href={generatedImage}
                                download="ai-thumbnail.png"
                                className="inline-block py-2 px-6 bg-pink-600 hover:bg-pink-700 text-white font-semibold rounded-lg shadow-md focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-pink-500 focus:ring-offset-gray-900 transition-all duration-200 transform hover:scale-105"
                              >
                                Download Thumbnail
                              </a>
                               <button
                                onClick={() => setIsEditing(true)}
                                className="py-2 px-6 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg shadow-md transition-all flex items-center gap-2 transform hover:scale-105"
                              >
                                <PencilIcon className="w-5 h-5"/>
                                Edit
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </main>
            </div>
          </div>
        </SignedIn>
      </>
    );
};

export default App;