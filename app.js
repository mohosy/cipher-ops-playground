const cipherType = document.getElementById("cipherType");
const mode = document.getElementById("mode");
const keyInput = document.getElementById("key");
const inputText = document.getElementById("inputText");
const outputText = document.getElementById("outputText");
const metrics = document.getElementById("metrics");
const ranking = document.getElementById("ranking");
const chart = document.getElementById("freqChart");
const ctx = chart.getContext("2d");

const englishFreq = {
  A: 8.2, B: 1.5, C: 2.8, D: 4.3, E: 12.7, F: 2.2, G: 2.0, H: 6.1,
  I: 7.0, J: 0.15, K: 0.8, L: 4.0, M: 2.4, N: 6.7, O: 7.5, P: 1.9,
  Q: 0.1, R: 6.0, S: 6.3, T: 9.1, U: 2.8, V: 1.0, W: 2.4, X: 0.15,
  Y: 2.0, Z: 0.07
};

function normalizeShift(n) {
  const value = Number.parseInt(n, 10);
  if (Number.isNaN(value)) return 0;
  return ((value % 26) + 26) % 26;
}

function caesar(text, shift, decode = false) {
  const s = decode ? (26 - shift) % 26 : shift;
  return text.replace(/[a-z]/gi, (char) => {
    const base = char <= "Z" ? 65 : 97;
    const code = char.charCodeAt(0) - base;
    return String.fromCharCode(base + ((code + s) % 26));
  });
}

function atbash(text) {
  return text.replace(/[a-z]/gi, (char) => {
    const base = char <= "Z" ? 65 : 97;
    const code = char.charCodeAt(0) - base;
    return String.fromCharCode(base + (25 - code));
  });
}

function cleanKey(key) {
  return key.toUpperCase().replace(/[^A-Z]/g, "") || "KEY";
}

function vigenere(text, key, decode = false) {
  const safeKey = cleanKey(key);
  let idx = 0;
  return text.replace(/[a-z]/gi, (char) => {
    const keyShift = safeKey.charCodeAt(idx % safeKey.length) - 65;
    const shift = decode ? (26 - keyShift) % 26 : keyShift;
    idx += 1;
    const base = char <= "Z" ? 65 : 97;
    const code = char.charCodeAt(0) - base;
    return String.fromCharCode(base + ((code + shift) % 26));
  });
}

function railFenceEncode(text, rails) {
  const rows = Array.from({ length: rails }, () => []);
  let rail = 0;
  let dir = 1;

  for (const ch of text) {
    rows[rail].push(ch);
    rail += dir;
    if (rail === 0 || rail === rails - 1) dir *= -1;
  }

  return rows.flat().join("");
}

function railFenceDecode(cipher, rails) {
  if (rails <= 1 || !cipher.length) return cipher;

  const pattern = [];
  let rail = 0;
  let dir = 1;
  for (let i = 0; i < cipher.length; i += 1) {
    pattern.push(rail);
    rail += dir;
    if (rail === 0 || rail === rails - 1) dir *= -1;
  }

  const counts = Array.from({ length: rails }, (_, r) => pattern.filter((p) => p === r).length);
  const railsData = [];
  let pos = 0;
  for (const count of counts) {
    railsData.push(cipher.slice(pos, pos + count).split(""));
    pos += count;
  }

  const pointers = Array.from({ length: rails }, () => 0);
  return pattern
    .map((r) => {
      const char = railsData[r][pointers[r]];
      pointers[r] += 1;
      return char;
    })
    .join("");
}

function railFence(text, key, decode = false) {
  const rails = Math.max(2, Math.min(10, Number.parseInt(key, 10) || 3));
  return decode ? railFenceDecode(text, rails) : railFenceEncode(text, rails);
}

function transformText() {
  const text = inputText.value;
  const cipher = cipherType.value;
  const decode = mode.value === "decode";
  const key = keyInput.value;

  if (cipher === "caesar") return caesar(text, normalizeShift(key), decode);
  if (cipher === "vigenere") return vigenere(text, key, decode);
  if (cipher === "atbash") return atbash(text);
  return railFence(text, key, decode);
}

function frequencyProfile(text) {
  const letters = text.toUpperCase().replace(/[^A-Z]/g, "");
  const counts = Object.fromEntries("ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map((l) => [l, 0]));

  for (const ch of letters) counts[ch] += 1;
  const total = letters.length || 1;

  return Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, (v / total) * 100]));
}

function shannonEntropy(text) {
  const chars = text.split("");
  const total = chars.length || 1;
  const map = new Map();
  chars.forEach((ch) => map.set(ch, (map.get(ch) || 0) + 1));

  let entropy = 0;
  for (const count of map.values()) {
    const p = count / total;
    entropy -= p * Math.log2(p);
  }
  return entropy;
}

function chiSquared(profile) {
  let sum = 0;
  for (const [letter, expected] of Object.entries(englishFreq)) {
    const observed = profile[letter] || 0;
    const diff = observed - expected;
    sum += (diff * diff) / Math.max(expected, 0.01);
  }
  return sum;
}

function renderChart(profile) {
  const rect = chart.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  chart.width = Math.floor(rect.width * dpr);
  chart.height = Math.floor(rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const width = chart.clientWidth;
  const height = chart.clientHeight;
  const letters = Object.keys(profile);
  const maxVal = Math.max(12, ...Object.values(profile));

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#09111a";
  ctx.fillRect(0, 0, width, height);

  const barW = width / letters.length;
  letters.forEach((letter, idx) => {
    const val = profile[letter];
    const barH = (val / maxVal) * (height - 34);
    const x = idx * barW + 2;
    const y = height - barH - 18;

    ctx.fillStyle = "#53c8ff";
    ctx.fillRect(x, y, barW - 4, barH);
    if (idx % 2 === 0) {
      ctx.fillStyle = "#c8d7ee";
      ctx.font = "10px IBM Plex Sans, sans-serif";
      ctx.fillText(letter, x + 2, height - 6);
    }
  });
}

function rankCaesarCandidates(text) {
  const clean = text.toUpperCase().replace(/[^A-Z]/g, "");
  const scored = [];

  for (let shift = 0; shift < 26; shift += 1) {
    const decoded = caesar(clean, shift, true);
    const score = chiSquared(frequencyProfile(decoded));
    scored.push({ shift, score, snippet: decoded.slice(0, 55) || "(empty)" });
  }

  scored.sort((a, b) => a.score - b.score);
  ranking.innerHTML = "";
  scored.slice(0, 5).forEach((item) => {
    const li = document.createElement("li");
    li.textContent = `Shift ${item.shift}: ${item.snippet}`;
    ranking.appendChild(li);
  });

  return scored[0];
}

function updateMetrics(input, output) {
  const inputEntropy = shannonEntropy(input).toFixed(2);
  const outputEntropy = shannonEntropy(output).toFixed(2);
  const len = output.length;
  const alpha = output.replace(/[^A-Za-z]/g, "").length;

  metrics.textContent = `Length: ${len} chars | Alphabetic: ${alpha} | Input entropy: ${inputEntropy} bits | Output entropy: ${outputEntropy} bits`;
}

function runTransform() {
  const input = inputText.value;
  const output = transformText();
  outputText.value = output;

  const profile = frequencyProfile(output);
  renderChart(profile);
  rankCaesarCandidates(output);
  updateMetrics(input, output);
}

function crackCaesar() {
  const best = rankCaesarCandidates(inputText.value);
  keyInput.value = String(best.shift);
  cipherType.value = "caesar";
  mode.value = "decode";
  runTransform();
}

document.getElementById("transformBtn").addEventListener("click", runTransform);
document.getElementById("crackBtn").addEventListener("click", crackCaesar);
[cipherType, mode, keyInput, inputText].forEach((el) => el.addEventListener("input", runTransform));
window.addEventListener("resize", runTransform);

runTransform();
