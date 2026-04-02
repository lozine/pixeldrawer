let canvas = document.getElementById("canvas");
let ctx = canvas.getContext("2d");
let canvasWrapper = document.getElementById("canvasWrapper");

document.addEventListener("dragstart", (e) => {
  if (e.target.tagName === "IMG") {
    e.preventDefault();
  }
});

let pixelSize = 20;
let grid = [];
let tool = "brush";

let baseColor = "#000000";
let opacity = 1;
let currentColor = "rgba(0,0,0,1)";

let history = [];
let redoStack = [];

let isPanning = false;
let isSaved = false;

// START
function startEditor(){
  let w = Math.min(256, +width.value);
  let h = Math.min(256, +height.value);

  canvas.width = w * pixelSize;
  canvas.height = h * pixelSize;

  grid = Array.from({length:h},()=>Array(w).fill(null));

  saveState();
  isSaved = false;

  startScreen.style.display="none";
  editor.style.display="block";

  createImportButton();
  draw();
}

// USCITA SICURA
window.onbeforeunload = function(){
  if(!isSaved){
    return "Hai modifiche non salvate.";
  }
}

// DRAW
function draw(){
  ctx.clearRect(0,0,canvas.width,canvas.height);

  for(let y=0;y<grid.length;y++){
    for(let x=0;x<grid[0].length;x++){
      if(grid[y][x]){
        ctx.fillStyle = grid[y][x];
        ctx.fillRect(x*pixelSize,y*pixelSize,pixelSize,pixelSize);
      }
      ctx.strokeStyle="#333";
      ctx.strokeRect(x*pixelSize,y*pixelSize,pixelSize,pixelSize);
    }
  }
}

// COLOR
function updateColor(){
  let r=parseInt(baseColor.substr(1,2),16);
  let g=parseInt(baseColor.substr(3,2),16);
  let b=parseInt(baseColor.substr(5,2),16);
  currentColor = `rgba(${r},${g},${b},${opacity})`;
}

function setTool(t){
  tool = t;
}

function setColor(c){
  baseColor = c;
  updateColor();
}

function toggleColorPanel(){
  colorPicker.click();
}

function clearCanvas(){
  if(!confirm("Vuoi davvero cancellare tutto?")) return;

  saveState();

  for(let y = 0; y < grid.length; y++){
    for(let x = 0; x < grid[0].length; x++){
      grid[y][x] = null;
    }
  }

  isSaved = false;
  draw();
}
colorPicker.oninput = e=>{
  baseColor = e.target.value;
  updateColor();
}

opacitySlider.oninput = e=>{
  let val = e.target.value;
  opacity = val / 100;
  opacityInput.value = val;
  updateColor();
}

opacityInput.oninput = e=>{
  let val = Math.max(0, Math.min(100, e.target.value));
  opacitySlider.value = val;
  opacity = val / 100;
  updateColor();
}

function toggleColorPanel(){
  colorPicker.click();
}

// DRAWING
canvas.onmousedown = e=>{
  if(e.button===1){
    isPanning = true;
    return;
  }
  saveState();
  paint(e);
}

canvas.onmouseup = ()=>{ isPanning = false; }

canvas.onmousemove = e=>{
  if(isPanning){
    canvasWrapper.scrollLeft -= e.movementX;
    canvasWrapper.scrollTop -= e.movementY;
    return;
  }
  if(e.buttons!==1) return;
  paint(e);
};

function paint(e){
  let rect = canvas.getBoundingClientRect();
  let x=Math.floor((e.clientX-rect.left)/pixelSize);
  let y=Math.floor((e.clientY-rect.top)/pixelSize);

  if(x<0||y<0||y>=grid.length||x>=grid[0].length)return;

  if(tool==="brush") grid[y][x]=currentColor;
  if(tool==="eraser") grid[y][x]=null;
  if(tool==="fill") floodFill(x,y,grid[y][x]);

  isSaved = false;
  draw();
}

// FILL
function floodFill(x,y,target){
  if(target===currentColor) return;

  let stack=[[x,y]];
  while(stack.length){
    let [cx,cy]=stack.pop();
    if(cx<0||cy<0||cy>=grid.length||cx>=grid[0].length) continue;
    if(grid[cy][cx]!==target) continue;

    grid[cy][cx]=currentColor;
    stack.push([cx+1,cy],[cx-1,cy],[cx,cy+1],[cx,cy-1]);
  }
}

// UNDO/REDO
function saveState(){
  history.push(JSON.stringify(grid));
  if(history.length>50) history.shift();
  redoStack=[];
}

function undo(){
  if(history.length<=1)return;
  redoStack.push(history.pop());
  grid=JSON.parse(history.at(-1));
  isSaved = false;
  draw();
}

function redo(){
  if(!redoStack.length)return;
  let s=redoStack.pop();
  history.push(s);
  grid=JSON.parse(s);
  isSaved = false;
  draw();
}

// =======================
// ZOOM MIGLIORATO
// =======================

canvas.onwheel=e=>{
  e.preventDefault();
  pixelSize += e.deltaY>0?-0.5:0.5;
  pixelSize=Math.max(2,Math.min(80,pixelSize));
  zoomSlider.value=pixelSize;
  resize();
}

zoomSlider.min = 2;
zoomSlider.max = 80;
zoomSlider.step = 0.5;

zoomSlider.oninput=e=>{
  pixelSize=+e.target.value;
  resize();
}

function zoomIn(){
  pixelSize=Math.min(80,pixelSize+0.5);
  zoomSlider.value=pixelSize;
  resize();
}

function zoomOut(){
  pixelSize=Math.max(2,pixelSize-0.5);
  zoomSlider.value=pixelSize;
  resize();
}

function resize(){
  canvas.width=grid[0].length*pixelSize;
  canvas.height=grid.length*pixelSize;
  draw();
}

// EXPORT
function downloadPNG(){
  let scale=+prompt("Scala finale",10)||1;

  let c=document.createElement("canvas");
  let t=c.getContext("2d");

  c.width=grid[0].length*scale;
  c.height=grid.length*scale;

  for(let y=0;y<grid.length;y++){
    for(let x=0;x<grid[0].length;x++){
      if(grid[y][x]){
        t.fillStyle=grid[y][x];
        t.fillRect(x*scale,y*scale,scale,scale);
      }
    }
  }

  let a=document.createElement("a");
  a.href=c.toDataURL();
  a.download="pixel.png";
  a.click();

  isSaved = true;
}

// =======================
// IMPORT PROFESSIONALE
// =======================

function createImportButton(){
  let btn = document.createElement("img");
  btn.src = "image.png";
  btn.style.position = "fixed";
  btn.style.top = "20px";
  btn.style.right = "20px";
  btn.style.width = "40px";
  btn.style.cursor = "pointer";

  btn.onclick = openImage;

  document.body.appendChild(btn);
}

function openImage(){
  let input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*";

  input.onchange = e=>{
    let file = e.target.files[0];
    let img = new Image();
    img.src = URL.createObjectURL(file);

    img.onload = ()=>{
      showImportModal(img);
    }
  }

  input.click();
}

function showImportModal(img){
  let overlay = document.createElement("div");
  overlay.style.position="fixed";
  overlay.style.top=0;
  overlay.style.left=0;
  overlay.style.width="100%";
  overlay.style.height="100%";
  overlay.style.background="rgba(0,0,0,0.7)";
  overlay.style.display="flex";
  overlay.style.justifyContent="center";
  overlay.style.alignItems="center";

  let box = document.createElement("div");
  box.style.background="#2a2a2a";
  box.style.padding="20px";
  box.style.borderRadius="10px";
  box.style.textAlign="center";

  box.innerHTML = `
    <h3>Importa immagine</h3>
    <button id="fit">Adatta al progetto</button><br><br>
    <input id="w" type="number" placeholder="Larghezza (max 256)"><br><br>
    <input id="h" type="number" placeholder="Altezza (max 256)"><br><br>
    <button id="custom">Usa dimensioni personalizzate</button>
  `;

  overlay.appendChild(box);
  document.body.appendChild(overlay);

  box.querySelector("#fit").onclick = ()=>{
    applyImage(img, grid[0].length, grid.length);
    overlay.remove();
  }

  box.querySelector("#custom").onclick = ()=>{
    let w = Math.min(256, +box.querySelector("#w").value || img.width);
    let h = Math.min(256, +box.querySelector("#h").value || img.height);

    grid = Array.from({length:h},()=>Array(w).fill(null));
    applyImage(img, w, h);
    overlay.remove();
  }
}

function applyImage(img, w, h){
  let temp = document.createElement("canvas");
  let tctx = temp.getContext("2d");

  temp.width = w;
  temp.height = h;

  tctx.drawImage(img, 0, 0, w, h);

  let data = tctx.getImageData(0,0,w,h).data;

  for(let y=0;y<h;y++){
    for(let x=0;x<w;x++){
      let i=(y*w+x)*4;
      let r=data[i];
      let g=data[i+1];
      let b=data[i+2];
      let a=data[i+3]/255;

      grid[y][x]=`rgba(${r},${g},${b},${a})`;
    }
  }

  resize();
  isSaved = false;
}