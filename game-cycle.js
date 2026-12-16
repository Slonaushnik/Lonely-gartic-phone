const menu = document.getElementById("menu");
const settings = document.getElementById("settings");

const firstDiscr = document.getElementById("first-discription");
const drawingScreen = document.getElementById("drawing");
const discr = document.getElementById("discription");
const resultsScreen = document.getElementById("results");

const firstDiscriptionInput = document.getElementById("first-discription-input");

const discriptionInput = document.getElementById("discription-input");

const drawingPrompt = document.getElementById("drawing-prompt");

const drawingTitle = document.getElementById("drawing-title");

const picture = document.getElementById("picture");

const canvas1 = document.getElementById("drawing-canvas");
const ctx1 = canvas1.getContext("2d");



const WORKER_URL = "http://localhost:8787";

// Участники игры
const players = [
    {
        name: "Ты",
        history: []
    },
    {
        name: "ИИ №1",
        history: []
    },
    {
        name: "ИИ №2",
        history: []
    },
    {
        name: "ИИ №3",
        history: []
    }
];


let currentRound = 1;

let preparedResults = [];

let textPreparation = null;
let drawingPreparation = null;
let discriptionPreparation = null;  


// Отправка запроса Worker и получение JSON
async function sendAIRequest(endpoint, data) {
    const response = await fetch(`${WORKER_URL}/${endpoint}`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(data)
    });
    
    if (!response.ok) {
        const error = await response.text();
        throw new Error(error);
    }
    
    return response;
}

// Генерация текста
async function generateAIText() {
    const response = await sendAIRequest("text", {
        prompt: "Придумай одну совершенно случайную, необычную и забавную идею для рисунка."
    });

    const data = await response.json();
    return data.result;
}

// Генерация изображения
async function generateAIImage(prompt) {
    const response = await sendAIRequest("image", {
        prompt: prompt
    });

    const blob = await response.blob();

    // Преобразуем изображение в Data URL,
    // чтобы сохранить его в истории игры
    return await new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);

        reader.readAsDataURL(blob);
    });
}

// Описание изображения
async function generateAIDiscription(image) {
    const response = await sendAIRequest("describe", {
        image: image
    });

    return await response.json();
}

function prepareTextRound() {
    if (!textPreparation) {
        textPreparation = Promise.all(
            players.slice(1).map(() => generateAIText())
        ).then(results => {
            preparedResults = results;
            return results;
        }).catch(error => {
            textPreparation = null;
            throw error;
        });
    }

    return textPreparation;
}


function prepareDrawingRound() {
    if (!drawingPreparation) {
        drawingPreparation = Promise.all(
            players.slice(1).map(player =>
                generateAIImage(player.received.content)
            )
        ).then(results => {
            preparedResults = results;
            return results;
        }).catch(error => {
            drawingPreparation = null;
            throw error;
        });
    }

    return drawingPreparation;
}

function prepareDiscriptionRound() {
    if (!discriptionPreparation) {
        discriptionPreparation = Promise.all(
            players.slice(1).map(player =>
                generateAIDiscription(player.received.content)
            )
        ).then(results => {
            preparedResults = results;
            return results;
        }).catch(error => {
            discriptionPreparation = null;
            throw error;
        });
    }

    return discriptionPreparation;
}






function startGame() {
    currentRound = 1;
    preparedResults = [];

    textPreparation = null;
    drawingPreparation = null;
    discriptionPreparation = null;
    
    players.forEach(player => {
        player.history = [];
    });

    settings.hidden = true;
    menu.hidden = true;

    showFirstDiscription();
    
    prepareTextRound().catch(error => {
    console.error("Ошибка подготовки текстов:", error);
    });
}


function hideAllScreens() {
    firstDiscr.hidden = true;
    drawingScreen.hidden = true;
    discr.hidden = true;
    resultsScreen.hidden = true;
}


function showFirstDiscription() {
    hideAllScreens();

    firstDiscr.hidden = false;
}



async function finishFirstDiscription() {
    const text = firstDiscriptionInput.value.trim();

    if (!text) {
        alert("Сначала напиши описание!");
        return;
    }

    try {
        // Ждём завершения генерации текстов ИИ
        await prepareTextRound();

        // Сохраняем текст человека
        players[0].history.push({
            type: "text",
            content: text
        });

        // Сохраняем заранее подготовленные тексты ИИ
        for (let i = 1; i < players.length; i++) {
            players[i].history.push({
                type: "text",
                content: preparedResults[i - 1]
            });
        }

        passResults();

        currentRound = 2;
        showDrawingRound();

        prepareDrawingRound().catch(error => {
            console.error("Ошибка подготовки рисунков:", error);
        });

    } catch (error) {
        console.error("Ошибка подготовки текстов:", error);
        alert("Не удалось получить тексты от ИИ.");
    }
}




// Передача результатов следующему участнику
function passResults() {
    // Каждый получает результат предыдущего участника
    for (let i = 0; i < players.length; i++) {
        const previousIndex =
            (i - 1 + players.length) % players.length;

        const previousResult =
            players[previousIndex].history[
                players[previousIndex].history.length - 1
            ];

        players[i].received = previousResult;
    }
}


// Раунд 2 и 4: рисование
function showDrawingRound() {
    hideAllScreens();

    drawingScreen.hidden = false;
    clearCanvas()
    if (currentRound === 2) {
        drawingTitle.textContent =
            "Раунд 2. Нарисуй по описанию";
    } else {
        drawingTitle.textContent =
            "Раунд 4. Нарисуй по описанию";
    }
   
    // Человек видит описание, которое ему передали
    drawingPrompt.textContent =
        players[0].received.content;

    // Очищаем холст
    ctx1.clearRect(0, 0, canvas1.width, canvas1.height);
}



// Сохраняем рисунок человека
function saveHumanDrawing() {
    return canvas1.toDataURL("image/png");
}




async function finishDrawing() {
    
    try {
        await prepareDrawingRound();

        players[0].history.push({
            type: "image",
            content: saveHumanDrawing()
        });

        // Сохраняем подготовленные рисунки ИИ
        for (let i = 1; i < players.length; i++) {
            players[i].history.push({
                type: "image",
                content: preparedResults[i - 1]
            });
        }

        passResults();

        if (currentRound === 2) {
            currentRound = 3;
            showDiscriptionRound();

            prepareDiscriptionRound().catch(error => {
                console.error("Ошибка подготовки описаний:", error);
            });
        } else {
            showResults();
        }

    } catch (error) {
        console.error("Ошибка подготовки рисунков:", error);
        alert("Не удалось получить рисунки от ИИ.");
    }
}



// Раунд 3: описание рисунков
function showDiscriptionRound() {
    hideAllScreens();

    discr.hidden = false;

    // Показываем человеку рисунок предыдущего участника
    picture.src = players[0].received.content;

    discriptionInput.value = "";
}


// Завершение раунда описания
async function finishDiscription() {
    const text = discriptionInput.value.trim();

    if (!text) {
        alert("Сначала опиши рисунок!");
        return;
    }

    try {
        // Ждём завершения описаний ИИ
        await prepareDiscriptionRound();

        // Сохраняем описание человека
        players[0].history.push({
            type: "text",
            content: text
        });

        // Сохраняем описания ИИ
        for (let i = 1; i < players.length; i++) {
            players[i].history.push({
                type: "text",
                content: preparedResults[i - 1]
            });
        }

        passResults();

        currentRound = 4;
        showDrawingRound();

        drawingPreparation = null;

        prepareDrawingRound().catch(error => {
            console.error("Ошибка подготовки рисунков:", error);
        });

    } catch (error) {
        console.error("Ошибка подготовки описаний:", error);
        alert("Не удалось получить описания от ИИ.");
    }
}



function showResults() {
    hideAllScreens();
    resultsScreen.hidden = false;

    // При открытии результатов показываем первую историю
    const storySelect = document.getElementById("story-select");

    storySelect.value = "0";
    showSelectedStory();

    storySelect.onchange = showSelectedStory;
}


function showSelectedStory() {
    const storyNumber = Number(
        document.getElementById("story-select").value
    );

    const container = document.getElementById("story-container");

    container.innerHTML = "";

    for (let round = 0; round < 4; round++) {

        const playerIndex = (storyNumber + round) % players.length;

        const item = players[playerIndex].history[round];

        const block = document.createElement("div");
        block.className = "history-block";

        const heading = document.createElement("h3");
        heading.textContent =
            `Раунд ${round + 1} — ${players[playerIndex].name}`;

        block.appendChild(heading);

        if (item.type === "text") {
            const paragraph = document.createElement("p");
            paragraph.textContent = item.content;

            block.appendChild(paragraph);
        }

        if (item.type === "image") {
            const img = document.createElement("img");

            img.src = item.content;
            img.alt = "Рисунок участника";
            img.style.maxWidth = "300px";
            img.style.maxHeight = "300px";

            block.appendChild(img);
        }

        container.appendChild(block);
    }
}



// Кнопки
document.getElementById("play-btn").addEventListener("click", () => {
    settings.hidden = false;
    menu.hidden = true;
});

document.getElementById("begin-btn").addEventListener("click", () => {
    startGame();
});

document.getElementById("first-finish-btn").addEventListener("click", finishFirstDiscription);

document.getElementById("drawing-finish-btn").addEventListener("click", finishDrawing);
                        
document.getElementById("discription-finish-btn").addEventListener("click", finishDiscription);
