function clearCanvas(){
    floodFill(0, 0, "#ffffff");
}


function floodFill(startX, startY, color) {

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

    const pixels = imageData.data;

    const startIndex = (startY * canvas.width + startX) * 4;

    const targetR = pixels[startIndex];
    const targetG = pixels[startIndex + 1];
    const targetB = pixels[startIndex + 2];
    const targetA = pixels[startIndex + 3];
    console.log(color)
    const fillR = parseInt(color.slice(1, 3), 16);
    const fillG = parseInt(color.slice(3, 5), 16);
    const fillB = parseInt(color.slice(5, 7), 16);

    if (targetR === fillR && targetG === fillG && targetB === fillB &&targetA === 255) {
        return;
    }

    function matches(index) {
        const tolerance = 20;
        return (
            Math.abs(pixels[index] - targetR) <= tolerance &&
            Math.abs(pixels[index + 1] - targetG) <= tolerance &&
            Math.abs(pixels[index + 2] - targetB) <= tolerance &&
            Math.abs(pixels[index + 3] - targetA) <= tolerance
        );
    }

    const stack = [];

    function addPixel(x, y) {
        if (x >= 0 &&  y >= 0 && x < canvas.width && y < canvas.height) {

            const index = (y * canvas.width + x) * 4;

            if (matches(index)){
                pixels[index] = fillR;
                pixels[index + 1] = fillG;
                pixels[index + 2] = fillB;
                pixels[index + 3] = 255;

                stack.push([x, y]);
            };
        }
    }

    addPixel(startX, startY);

    while (stack.length > 0) {

        const [x, y] = stack.pop();

        addPixel(x + 1, y);
        addPixel(x - 1, y);
        addPixel(x, y + 1);
        addPixel(x, y - 1);
    }

    ctx.putImageData(imageData, 0, 0);
}

function stopDrawing() {
    isDrawing = false;
    ctx.beginPath();
}



const canvas = document.getElementById("drawing-canvas");
const ctx = canvas.getContext("2d");

const brushBtn = document.getElementById("brush-btn");
const eraserBtn = document.getElementById("eraser-btn");
const fillBtn = document.getElementById("fill-btn");

ctx.fillStyle = "red";
ctx.fillRect(0, 0, canvas.width, canvas.height);

ctx.lineCap = "round";
ctx.lineJoin = "round";

let brushColor = "#000000";
let brushSize = 5;
let isDrawing = false;
let mode = 0;
let lastImages = [ctx.getImageData(0, 0, canvas.width, canvas.height)];
let currentImageInd = 0;

canvas.addEventListener("pointerdown", (event) => {
    
    const rect = canvas.getBoundingClientRect();
    
    const x = Math.floor((event.clientX - rect.left) * canvas.width / rect.width);
    const y = Math.floor((event.clientY - rect.top) * canvas.height / rect.height);
    
    if (mode == 0 || mode == 1) {
        isDrawing = true;
        canvas.setPointerCapture(event.pointerId);      
        
        ctx.beginPath();
        ctx.moveTo(x, y);
    } else if (mode == 2) {
        floodFill(x, y, document.getElementById("brush-color").value);
    }
});


canvas.addEventListener("pointermove", (event) => {
    brushColor = document.getElementById("brush-color").value;
    if (isDrawing){
        const rect = canvas.getBoundingClientRect();
        
        const x = (event.clientX - rect.left) * canvas.width / rect.width;
        const y = (event.clientY - rect.top) * canvas.height / rect.height;
        
        console.log(mode);
        ctx.strokeStyle = (mode == 1) ? "white" : brushColor;
        ctx.lineWidth = brushSize;
        
        ctx.lineTo(x, y);
        ctx.stroke();
    }
});

canvas.addEventListener("pointerup",(event) => {
    stopDrawing();

    lastImages = lastImages.slice(0, currentImageInd + 1);
    lastImages.push(
        ctx.getImageData(0, 0, canvas.width, canvas.height)
    );
    if (lastImages.length > 20) {
        lastImages.shift();
    }
    currentImageInd = lastImages.length - 1;
});

document.getElementById("brush-color").addEventListener("input", (event) => {
    brushColor = event.target.value;
    isEraser = false;
});

document.getElementById("brush-size").addEventListener("input", (event) => {
    brushSize = Number(event.target.value);
});

brushBtn.addEventListener("click", () => {
    mode = 0;
    brushBtn.classList.add("tool-active");
    eraserBtn.classList.remove("tool-active");
    fillBtn.classList.remove("tool-active");
});

eraserBtn.addEventListener("click", () => {
    mode = 1;
    brushBtn.classList.remove("tool-active");
    eraserBtn.classList.add("tool-active");
    fillBtn.classList.remove("tool-active");
});

fillBtn.addEventListener("click", () => {
    mode = 2;
    brushBtn.classList.remove("tool-active");
    eraserBtn.classList.remove("tool-active");
    fillBtn.classList.add("tool-active");
});


    document.addEventListener('keydown', (e) => {
        if((e.key.toLowerCase() == "z" || e.key.toLowerCase() == "я") && !isDrawing && currentImageInd > 0){
            currentImageInd--;
            ctx.putImageData(lastImages[currentImageInd], 0, 0);
            
        }
        if ((0) && currentImageInd < lastImages.length){

        }
    });


/*
document.getElementById("save-button").addEventListener("click", () => {
    const image = canvas.toDataURL("image/png");

    const link = document.createElement("a");
    link.href = image;
    link.download = "drawing.png";
    link.click();
});
*/

canvas.addEventListener("pointercancel", stopDrawing);
canvas.addEventListener("lostpointercapture", stopDrawing);

