import { Calculator } from "./calc.js";
import { solveEquation } from "./solver.js";

const calc = new Calculator();

const display = document.querySelector("#display");
const expression = document.querySelector("#expression");
const angle = document.querySelector("#angle");
const memory = document.querySelector("#memory");
const keys = document.querySelector(".calculator__keys");
const angleButton = document.querySelector('[data-action="angle"]');

// Maps each data-action in the HTML to a calculator method
const actions = {
    clear: () => calc.clear(),
    sign: () => calc.toggleSign(),
    percent: () => calc.applyFunction("percent"),
    decimal: () => calc.inputDecimal(),
    equals: () => calc.calculate(),
    backspace: () => calc.backspace(),
    open: () => calc.openBracket(),
    close: () => calc.closeBracket(),
    angle: () => calc.toggleAngle(),
    random: () => calc.random(),
    memoryAdd: () => calc.memoryAdd(),
    memorySubtract: () => calc.memorySubtract(),
    memoryRecall: () => calc.memoryRecall(),
    memoryClear: () => calc.memoryClear(),
};

// One click listener handles every button
keys.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) {
        return;
    }

    const { number, operator, action, constant } = button.dataset;
    const functionName = button.dataset.function;

    if (number !== undefined) calc.inputNumber(number);
    else if (operator !== undefined) calc.setOperator(operator);
    else if (functionName !== undefined) calc.applyFunction(functionName);
    else if (constant !== undefined) calc.insertConstant(constant);
    else if (action !== undefined) actions[action]();

    updateDisplay();
});

// Keyboard support
const keyboardActions = {
    Enter: "equals",
    "=": "equals",
    Escape: "clear",
    Backspace: "backspace",
    ".": "decimal",
    "%": "percent",
    "(": "open",
    ")": "close",
};

document.addEventListener("keydown", (event) => {
    // Let the equation box and its button handle their own keys
    if (event.target.closest(".solver")) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const { key } = event;

    if (/^[0-9]$/.test(key)) calc.inputNumber(key);
    else if (["+", "-", "*", "/", "^"].includes(key)) calc.setOperator(key);
    else if (key in keyboardActions) actions[keyboardActions[key]]();
    else return;

    // Stops Enter from also clicking a focused button
    event.preventDefault();
    updateDisplay();
});

// Equation solver
const solver = document.querySelector(".solver");
const equation = document.querySelector("#equation");
const solution = document.querySelector("#solution");

solver.addEventListener("submit", (event) => {
    event.preventDefault(); // stops the page from reloading
    solution.textContent = solveEquation(equation.value);
});

function updateDisplay() {
    const value = calc.displayValue;
    display.textContent = value;
    // Shrink long numbers so they fit
    const size = Math.min(64, display.clientWidth / (value.length * 0.62));
    display.style.fontSize = `${size}px`;

    expression.textContent = calc.expression;
    expression.scrollLeft = expression.scrollWidth; // show the newest part
    angle.textContent = calc.angleMode;
    // The button shows the mode you can switch to
    angleButton.textContent = calc.angleMode === "Deg" ? "Rad" : "Deg";
    memory.hidden = !calc.hasMemory;
}

updateDisplay();