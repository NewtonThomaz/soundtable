let audioCtx = null;
let masterGainNode = null;
let analyserNode = null;
const activeNodesMap = new Map(); // Guarda nós ativos de áudio para poder silenciá-los
const audioBuffersCache = new Map(); // Cache de AudioBuffers decodificados na memória
const audioLoadingState = new Map(); // Rastreia o estado: 'loading', 'loaded', 'failed'

// Inicialização segura do contexto de áudio em resposta a interações de usuário
function initAudioContext() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    
    // Criar o analisador real para o gráfico de frequências
    analyserNode = audioCtx.createAnalyser();
    analyserNode.fftSize = 64;
    
    // Controlar volume geral da aplicação
    masterGainNode = audioCtx.createGain();
    masterGainNode.gain.setValueAtTime(1.0, audioCtx.currentTime);
    
    // Conectar a cadeia de áudio: Fontes -> MasterVolume -> Analisador -> Alto-falantes
    masterGainNode.connect(analyserNode);
    analyserNode.connect(audioCtx.destination);
    
    startVisualizer();
    document.getElementById('visualizer-hint').classList.add('hidden');
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

// Pré-carrega arquivos de áudio assincronamente e salva no cache
async function preloadAudio(sound) {
  if (!sound || !sound.file) return null;
  if (audioBuffersCache.has(sound.id)) return audioBuffersCache.get(sound.id);
  
  // Se o som já estiver carregando, aguarda a conclusão
  if (audioLoadingState.get(sound.id) === 'loading') {
    return new Promise((resolve) => {
      const check = setInterval(() => {
        if (audioLoadingState.get(sound.id) !== 'loading') {
          clearInterval(check);
          resolve(audioBuffersCache.get(sound.id) || null);
        }
      }, 50);
    });
  }

  audioLoadingState.set(sound.id, 'loading');
  
  // Garante que o contexto esteja inicializado antes de decodificar
  const ctx = initAudioContext();
  
  try {
    const response = await fetch(sound.file);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const arrayBuffer = await response.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
    audioBuffersCache.set(sound.id, audioBuffer);
    audioLoadingState.set(sound.id, 'loaded');
    return audioBuffer;
  } catch (e) {
    console.warn(`[SoundPad] Fallback ativo para "${sound.name}". Arquivo (${sound.file}) indisponível ou bloqueado por CORS. Detalhes:`, e.message);
    audioLoadingState.set(sound.id, 'failed');
    return null;
  }
}

/* MATRIZ DE CONFIGURAÇÕES DE SÍNTESE DO BANCO DE 59 SONS MILITARES */
const CATEGORIES = {
  canções: "Canções Exército",
  toques_de_corneta: "Toques de Corneta"
};

// Lista de arquivos de Canções militar em Title Case
const CANCOES_FILES = [
  "Avante Camaradas EB.mp3",
  "Batista De Melo Banda EB.mp3",
  "Cancao Do Atirador EB.mp3",
  "Cancao Do Exercito.mp3",
  "Cancao Do Expedicionario.mp3",
  "Cancao Fibra De Herois Direto.mp3",
  "Cisne Branco Banda Marinha Japonesa.mp3",
  "Dobrado Batista De Melo Saudade Da Minha Terra.mp3",
  "Dobrado Batista De Melo.mp3",
  "Fibra De Heroi - Instrumental- Banda De Musica Da Base Aerea De Natal - Bant. Forca Aerea Brasi.mp3",
  "Fibra De Heroi Banda Civil.mp3",
  "Fibra De Herois.mp3",
  "Hino Nacional Instrumental.mp3",
  "Hino Nacional.mp3",
  "Musica Da Incorporacao Da Bandeira (320).mp3",
  "Musica Da Incorporacao Da Bandeira (64).mp3",
  "Os Vingadores Banda EEAR.mp3",
  "Saudade De Minha Terra Banda EB.mp3"
];

// Lista de arquivos de Toques de Corneta militar em Title Case e sem números
const CORNETA_FILES = [
  "Alto.mp3",
  "Aos Seus Lugares.mp3",
  "Apresentar Arma.mp3",
  "Arma Suspensa.mp3",
  "Armar Baioneta.mp3",
  "Avancar.mp3",
  "Avontade.mp3",
  "Caixa-E-Bumbo.mp3",
  "Cessar A Vontade.mp3",
  "Cessar.mp3",
  "Cobrir.mp3",
  "Cruzar Arma.mp3",
  "Desarmar Baioneta.mp3",
  "Descansar Armas.mp3",
  "Descansar.mp3",
  "Direita Volver (2).mp3",
  "Direita Volver (3).mp3",
  "Direita Volver.mp3",
  "Em Continencia Olhar A Esquerda.mp3",
  "Enfrente.mp3",
  "Esquerda Volver (2).mp3",
  "Esquerda Volver.mp3",
  "Firme.mp3",
  "Fora De Forma.mp3",
  "Inicio Do Expediente.mp3",
  "Marcar Passo.mp3",
  "Meia Volta Volver (2).mp3",
  "Meia Volta Volver.mp3",
  "Oficial Superior.mp3",
  "Olhar A Direita.mp3",
  "Olhar Frente.mp3",
  "Ombro Arma.mp3",
  "Ordinario Marche (2).mp3",
  "Ordinario Marche.mp3",
  "Preparar Para O Desfile.mp3",
  "Reunir.mp3",
  "Sentido.mp3",
  "Termino Do Expediente.mp3",
  "Toque Chefe Stg.mp3",
  "Toque De Alto.mp3",
  "Ultima Forma.mp3"
];

const SOUNDS_DATABASE = [];
let soundIdCounter = 1;

function cleanFileName(fileName) {
  // Remove a extensão do arquivo (.mp3, .mpeg, .mp4, .weba)
  let name = fileName.substring(0, fileName.lastIndexOf('.')) || fileName;
  // Substitui underlines e hifens por espaços
  name = name.replace(/[_-]/g, ' ');
  // Remove espaços repetidos
  name = name.replace(/\s+/g, ' ').trim();
  return name;
}

// Inserir Canções no Banco
CANCOES_FILES.forEach(fileName => {
  SOUNDS_DATABASE.push({
    id: soundIdCounter++,
    name: cleanFileName(fileName),
    category: "canções",
    duration: 30, // Estimativa para controle de loop
    file: `Canções/${fileName}`
  });
});

// Inserir Toques de Corneta no Banco
CORNETA_FILES.forEach(fileName => {
  SOUNDS_DATABASE.push({
    id: soundIdCounter++,
    name: cleanFileName(fileName),
    category: "toques_de_corneta",
    duration: 6, // Toques são geralmente mais curtos
    file: `Toques de Corneta/${fileName}`
  });
});

// Reproduz o som priorizando o buffer em cache, caindo de volta para som sintetizado proporcional se falhar
function playSyntheticSound(soundId, destinationNode, volumeMultiplier = 1.0) {
  const ctx = initAudioContext();
  const sound = SOUNDS_DATABASE.find(s => s.id === soundId);
  if (!sound) return { sources: [], duration: 0 };

  const outGain = ctx.createGain();
  outGain.gain.setValueAtTime(volumeMultiplier, ctx.currentTime);
  outGain.connect(destinationNode);

  const sources = [];
  const now = ctx.currentTime;

  // 1. Tentar reproduzir buffer em cache se já carregado
  if (audioBuffersCache.has(soundId)) {
    const buffer = audioBuffersCache.get(soundId);
    const sourceNode = ctx.createBufferSource();
    sourceNode.buffer = buffer;
    sourceNode.connect(outGain);
    sourceNode.start(now);
    sources.push(sourceNode);
    // Atualiza a duração com o tempo real de execução do buffer decodificado
    sound.duration = buffer.duration;
    return { sources, duration: buffer.duration };
  }

  // 2. Se não está em cache e não tentou carregar, dispara o carregamento assíncrono em background
  if (audioLoadingState.get(soundId) === undefined) {
    preloadAudio(sound);
  }

  // 3. Fallback Sintético Proporcional (se o arquivo físico de áudio falhar ou estiver carregando)
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain); gain.connect(outGain);
  
  // Tonalidade varia proporcionalmente com o ID para dar uma voz única a cada som no fallback
  const baseFreq = 220 + (sound.id * 12);
  osc.frequency.setValueAtTime(baseFreq, now);
  
  const duration = sound.category === "canções" ? 1.5 : 0.4;
  
  gain.gain.setValueAtTime(0.3, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  
  osc.start(now);
  osc.stop(now + duration + 0.1);
  sources.push(osc);

  return { sources, duration };
}

function startVisualizer() {
  const canvas = document.getElementById('visualizer');
  const canvasCtx = canvas.getContext('2d');
  const bufferLength = analyserNode.frequencyBinCount;
  const dataArray = new Uint8Array(bufferLength);

  function draw() {
    requestAnimationFrame(draw);
    analyserNode.getByteFrequencyData(dataArray);

    // Estilo de fundo do canvas com transparência
    canvasCtx.fillStyle = 'rgba(8, 9, 12, 0.2)';
    canvasCtx.fillRect(0, 0, canvas.width, canvas.height);

    const barWidth = (canvas.width / bufferLength) * 2.5;
    let barHeight;
    let x = 0;

    for (let i = 0; i < bufferLength; i++) {
      barHeight = dataArray[i] / 2;

      // Criar cores dinâmicas vibrantes (Cyan para Pink)
      const r = Math.floor(barHeight + (25 * (i/bufferLength)));
      const g = Math.floor(180 - (50 * (i/bufferLength)));
      const b = Math.floor(220 + (35 * (i/bufferLength)));

      canvasCtx.fillStyle = `rgb(${r},${g},${b})`;
      canvasCtx.fillRect(x, canvas.height - barHeight, barWidth - 1, barHeight);

      x += barWidth;
    }
  }

  // Redimensionar canvas adequadamente
  canvas.width = canvas.parentElement.clientWidth;
  canvas.height = canvas.parentElement.clientHeight;
  window.addEventListener('resize', () => {
    canvas.width = canvas.parentElement.clientWidth;
    canvas.height = canvas.parentElement.clientHeight;
  });

  draw();
}

const STATE = {
  loadedPads: Array(16).fill(null), // Array de 16 posições guardando { soundId, name, volume: 1.0, isLoop: false, intervalId: null }
  currentAssignTarget: null, // Guardará o ID do som que está esperando para ser carregado na mesa
  activeTab: 'mixer', // Controla abas no modo móvel
  selectedPadIndex: 0 // Começa selecionando o Pad 1 por padrão no editor
};

// Mapeamento das teclas do teclado físico de forma intuitiva
const KEY_MAPPINGS = {
  '1': 0,  '2': 1,  '3': 2,  '4': 3,
  'q': 4,  'w': 5,  'e': 6,  'r': 7,
  'a': 8,  's': 9,  'd': 10, 'f': 11,
  'z': 12, 'x': 13, 'c': 14, 'v': 15
};

// Lista de preset de 16 sons militares iniciais mapeados por ID correspondente à lista Title Case
const DEMO_PRESET = [
  1, 4, 12, 14,    // Canções: Avante Camaradas, Cancao Exercito, Fibra de Herois, Hino Nacional
  55, 41, 33, 25,  // Toques: Sentido, Firme, Descansar, À Vontade
  52, 19, 40, 36,  // Toques: Ordinário Marche, Alto, Esquerda Volver, Direita Volver
  21, 50, 26, 43   // Toques: Apresentar arma, Ombro arma, Caixa-e-Bumbo, Início do expediente
];

function renderPads() {
  const container = document.getElementById('pads-container');
  container.innerHTML = '';

  for (let i = 0; i < 16; i++) {
    const padData = STATE.loadedPads[i];
    const isSelected = STATE.selectedPadIndex === i;
    const padElement = document.createElement('article');
    
    // Estilos de borda otimizados para destacar a seleção e poupar espaço
    let borderStyle = isSelected 
      ? 'border-2 border-cyan-400 ring-4 ring-cyan-400/25 shadow-cyan-950/40' 
      : 'border border-neutral-700/60 sm:border-2';

    // Reduzi o preenchimento (padding) do pad de p-2 para p-1.5 no celular para ganhar área de texto útil
    padElement.className = `pad-slot relative aspect-square rounded-xl bg-neutral-800/80 ${borderStyle} p-1.5 sm:p-3 flex flex-col justify-between transition-all select-none cursor-pointer group`;
    padElement.dataset.padIndex = i;

    // Marcadores de Teclado (Key Bind) - Fontes maiores de [8px] para [10px]
    const keyLabel = Object.keys(KEY_MAPPINGS).find(key => KEY_MAPPINGS[key] === i).toUpperCase();

    if (padData) {
      padElement.classList.remove('bg-neutral-800/80');
      padElement.classList.add('bg-neutral-800/95', 'pad-glow-emerald');
      
      padElement.innerHTML = `
        <section class="flex items-start justify-between w-full">
          <span class="text-[10px] sm:text-xs bg-cyan-950 text-cyan-400 font-bold px-1.5 py-0.5 rounded border border-cyan-500/20">${keyLabel}</span>
          <!-- Indicador se está com Loop ativo -->
          ${padData.isLoop ? '<i class="fa-solid fa-rotate text-amber-400 text-xs animate-spin" style="animation-duration: 3s;"></i>' : ''}
        </section>
        
        <!-- Fonte expandida de text-[10px] para text-xs (com peso font-extrabold) -->
        <section class="text-center my-auto flex flex-col items-center justify-center overflow-hidden w-full px-0.5">
          <span class="text-xs sm:text-sm font-extrabold text-neutral-100 line-clamp-2 leading-tight break-words">${padData.name}</span>
        </section>

        <section class="flex items-center justify-between w-full">
          <!-- Indicador de Volume Compacto -->
          <span class="text-[10px] font-mono font-bold text-neutral-400">${Math.round(padData.volume * 100)}%</span>
          <!-- Luz indicativa de Play Ativo -->
          <span class="w-2 h-2 rounded-full bg-neutral-600 border border-neutral-500 shadow-sm" id="led-${i}"></span>
        </section>
      `;
    } else {
      // Template de Pad Vazio com tipografia melhorada
      padElement.innerHTML = `
        <section class="flex items-start justify-between w-full">
          <span class="text-[10px] sm:text-xs bg-neutral-900 text-neutral-500 px-1.5 py-0.5 rounded font-semibold">${keyLabel}</span>
        </section>
        <section class="text-center my-auto flex flex-col items-center justify-center opacity-40 group-hover:opacity-85 transition-opacity">
          <i class="fa-solid fa-plus text-xs sm:text-sm text-neutral-500 group-hover:text-cyan-400 mb-0.5"></i>
          <span class="text-[10px] sm:text-xs font-bold text-neutral-500">VAZIO</span>
        </section>
        <section class="h-1 w-full bg-neutral-800/40 rounded"></section>
      `;
    }

    // Adicionar eventos de interação nos pads
    padElement.addEventListener('mousedown', () => {
      if (STATE.currentAssignTarget !== null) {
        confirmAssign(i);
      } else {
        triggerPad(i);
      }
    });

    // Adicionar evento de touch para dispositivos móveis
    padElement.addEventListener('touchstart', (e) => {
      e.preventDefault(); // Evita clique duplo
      if (STATE.currentAssignTarget !== null) {
        confirmAssign(i);
      } else {
        triggerPad(i);
      }
    });

    container.appendChild(padElement);
  }
}

function renderPadEditor() {
  const editorContainer = document.getElementById('pad-editor');
  const i = STATE.selectedPadIndex;
  const padData = STATE.loadedPads[i];

  if (!padData) {
    // Se o pad selecionado estiver vazio
    editorContainer.innerHTML = `
      <section class="flex flex-col items-center justify-center py-4 text-center">
        <span class="text-xs font-bold text-neutral-400 mb-1 uppercase tracking-wider">Pad ${i + 1} Selecionado</span>
        <p class="text-xs text-neutral-500 max-w-xs leading-relaxed">
          Este canal está vazio. Selecione qualquer som na galeria abaixo e clique em <strong class="text-cyan-400">"Carregar"</strong> para colocá-lo aqui.
        </p>
      </section>
    `;
    return;
  }

  // Se houver um som carregado no pad selecionado
  editorContainer.innerHTML = `
    <header class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-neutral-900 pb-2.5 mb-1.5">
      <section>
        <span class="text-[10px] font-bold text-cyan-400 uppercase tracking-wider bg-cyan-950/40 px-2 py-0.5 rounded border border-cyan-800/20">Controle Ativo</span>
        <h3 class="font-extrabold text-sm sm:text-base text-white mt-1">Pad ${i + 1}: ${padData.name}</h3>
        <p class="text-xs text-neutral-400 uppercase font-semibold tracking-wide">${CATEGORIES[padData.category]}</p>
      </section>
      <button onclick="unloadPad(${i})" class="bg-rose-600/10 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-500/20 hover:border-rose-500 transition-all px-3.5 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95">
        <i class="fa-solid fa-trash-can text-sm"></i> LIMPAR PAD
      </button>
    </header>

    <!-- Área de Controles Grandes (Perfeitos para toque de dedão) -->
    <section class="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 items-center pt-1">
      
      <!-- Controle de Volume Gigante -->
      <section class="bg-neutral-900/60 p-3 rounded-lg border border-neutral-800/40">
        <section class="flex items-center justify-between mb-2">
          <span class="text-xs font-semibold text-neutral-300 flex items-center gap-1.5"><i class="fa-solid fa-volume-low text-neutral-500"></i> Volume do Canal</span>
          <span class="text-xs sm:text-sm font-mono font-bold text-cyan-400" id="editor-vol-lbl">${Math.round(padData.volume * 100)}%</span>
        </section>
        <section class="flex items-center gap-3">
          <!-- Toque de dedão otimizado com trilho largo (h-3) -->
          <input type="range" min="0" max="1" step="0.05" value="${padData.volume}" oninput="changePadVolume(${i}, this.value)" class="w-full h-3 bg-neutral-950 accent-cyan-400 rounded-lg appearance-none cursor-pointer">
        </section>
      </section>

      <!-- Controle de Loop Grande -->
      <button onclick="togglePadLoop(${i})" class="w-full flex items-center justify-between p-3 sm:p-3.5 rounded-lg border transition-all active:scale-[0.98] ${
        padData.isLoop 
          ? 'bg-amber-500/20 text-amber-400 border-amber-500/40 font-bold shadow-lg' 
          : 'bg-neutral-900/60 text-neutral-400 border-neutral-800/40 hover:text-neutral-200'
      }">
        <section class="flex items-center gap-2">
          <i class="fa-solid fa-rotate text-sm ${padData.isLoop ? 'animate-spin' : ''}" style="animation-duration: 4s;"></i>
          <section class="text-left">
            <p class="text-xs font-bold leading-none">Repetição (Loop)</p>
            <p class="text-[10px] text-neutral-500 mt-1">Tocar continuamente</p>
          </section>
        </section>
        <span class="text-xs font-bold uppercase font-mono">${padData.isLoop ? 'LIGADO' : 'DESLIGADO'}</span>
      </button>

    </section>
  `;
}

function changePadVolume(padIndex, volume) {
  if (STATE.loadedPads[padIndex]) {
    STATE.loadedPads[padIndex].volume = parseFloat(volume);
    
    // Atualiza o texto do valor no editor
    const volLbl = document.getElementById('editor-vol-lbl');
    if (volLbl) {
      volLbl.textContent = `${Math.round(volume * 100)}%`;
    }

    // Renderiza apenas os pads para atualizar o indicador de % do pad sem perder o foco
    renderPads();
  }
}

function renderGallery(filterCategory = 'all', searchKeyword = '') {
  const container = document.getElementById('gallery-container');
  container.innerHTML = '';

  let filteredSounds = SOUNDS_DATABASE;

  // Filtrar por categoria
  if (filterCategory !== 'all') {
    filteredSounds = filteredSounds.filter(sound => sound.category === filterCategory);
  }

  // Filtrar por palavra chave na barra de busca
  if (searchKeyword.trim() !== '') {
    const keyword = searchKeyword.toLowerCase();
    filteredSounds = filteredSounds.filter(sound => sound.name.toLowerCase().includes(keyword));
  }

  if (filteredSounds.length === 0) {
    container.innerHTML = `
      <section class="col-span-full py-8 text-center text-neutral-500 text-sm">
        <i class="fa-solid fa-box-open text-2xl mb-2 block"></i> Nenhum som militar encontrado.
      </section>
    `;
    return;
  }

  filteredSounds.forEach(sound => {
    const itemCard = document.createElement('article');
    // Espaço interno expandido para p-2.5 sm:p-4 para dedões maiores
    itemCard.className = `bg-neutral-800/40 border border-neutral-800 hover:border-neutral-700 p-2.5 sm:p-3 rounded-xl flex items-center justify-between gap-3 transition-all hover:-translate-y-0.5`;

    itemCard.innerHTML = `
      <section class="flex items-center gap-2.5 overflow-hidden">
        <!-- Botão de pre-listen aumentado para 36px (w-9 h-9) para facilitar clique no mobile -->
        <button onclick="preListenSound(${sound.id}, event)" class="w-9 h-9 rounded-lg bg-neutral-800 hover:bg-cyan-500/20 text-neutral-400 hover:text-cyan-400 flex items-center justify-center transition-colors shrink-0 active:scale-90">
          <i class="fa-solid fa-play text-xs"></i>
        </button>
        <section class="overflow-hidden">
          <h4 class="font-extrabold text-xs sm:text-sm text-neutral-200 truncate">${sound.name}</h4>
          <span class="text-[10px] text-neutral-400 uppercase tracking-wide font-semibold">${CATEGORIES[sound.category]}</span>
        </section>
      </section>

      <button onclick="startAssign(${sound.id}, event)" class="bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs px-3 py-2 rounded-lg shrink-0 transition-all flex items-center gap-1 active:scale-95 shadow-md shadow-cyan-950/20">
        <i class="fa-solid fa-arrow-left"></i> Carregar
      </button>
    `;

    container.appendChild(itemCard);
  });
}

// 1. Iniciando o carregamento (Entra em modo de atribuição de pad)
function startAssign(soundId, event) {
  if (event) event.stopPropagation();
  initAudioContext(); // Libera áudio no clique
  STATE.currentAssignTarget = soundId;
  
  const sound = SOUNDS_DATABASE.find(s => s.id === soundId);
  showToast('Modo de Carregamento', `Escolha um pad (1 a 16) para colocar "${sound.name}"`, 'cyan');

  // Ir para aba do mixer se estiver no mobile para conseguir carregar visualmente
  if (window.innerWidth < 1024) {
    document.getElementById('tab-trigger-mixer').click();
  }

  // Mostrar alerta na tela
  document.getElementById('assign-alert').classList.remove('hidden');

  // Adicionar efeitos piscantes nos 16 pads
  const pads = document.querySelectorAll('.pad-slot');
  pads.forEach(pad => {
    pad.classList.add('pulsing-target');
  });
}

// 2. Confirma a alocação do som no Pad selecionado
function confirmAssign(padIndex) {
  if (STATE.currentAssignTarget === null) return;

  const sound = SOUNDS_DATABASE.find(s => s.id === STATE.currentAssignTarget);
  
  // Limpar loop anterior se existir
  if (STATE.loadedPads[padIndex] && STATE.loadedPads[padIndex].intervalId) {
    clearInterval(STATE.loadedPads[padIndex].intervalId);
  }

  STATE.loadedPads[padIndex] = {
    id: sound.id,
    name: sound.name,
    category: sound.category,
    duration: sound.duration,
    volume: 1.0,
    isLoop: false,
    intervalId: null
  };

  // Pré-carrega o som em background
  preloadAudio(sound);

  // Desativar efeitos de carregamento
  STATE.currentAssignTarget = null;
  document.getElementById('assign-alert').classList.add('hidden');
  
  const pads = document.querySelectorAll('.pad-slot');
  pads.forEach(pad => {
    pad.classList.remove('pulsing-target');
  });

  // Foca automaticamente no pad que acabou de receber o som
  STATE.selectedPadIndex = padIndex;

  renderPads();
  renderPadEditor();
  showToast('Som Carregado', `"${sound.name}" pronto no Pad ${padIndex + 1}`, 'emerald');
}

function unloadPad(padIndex) {
  const padData = STATE.loadedPads[padIndex];
  if (!padData) return;

  if (padData.intervalId) {
    clearInterval(padData.intervalId);
  }

  STATE.loadedPads[padIndex] = null;
  
  renderPads();
  renderPadEditor();
  showToast('Pad Limpo', `O Pad ${padIndex + 1} foi descarregado`, 'rose');
}

// Ativar/Desativar modo Loop do Pad
function togglePadLoop(padIndex) {
  const padData = STATE.loadedPads[padIndex];
  if (!padData) return;

  padData.isLoop = !padData.isLoop;

  if (padData.isLoop) {
    // Iniciar intervalo para repetir o áudio periodicamente baseado na duração estimada
    triggerPad(padIndex);
    
    padData.intervalId = setInterval(() => {
      triggerPad(padIndex);
    }, padData.duration * 1000);
    showToast('Modo Loop Ligado', `"${padData.name}" tocando continuamente`, 'amber');
  } else {
    // Parar o agendador de loop
    if (padData.intervalId) {
      clearInterval(padData.intervalId);
      padData.intervalId = null;
    }
    showToast('Modo Loop Desligado', `"${padData.name}" tocará apenas uma vez`, 'cyan');
  }

  renderPads();
  renderPadEditor();
}

// Ouvir som rápido na Galeria (Sem carregar na mesa)
function preListenSound(soundId, event) {
  if (event) event.stopPropagation();
  initAudioContext();
  
  const sound = SOUNDS_DATABASE.find(s => s.id === soundId);
  showToast('Pré-escuta', `Ouvindo prévia de "${sound.name}"`, 'cyan');

  // Toca diretamente na saída geral (Master)
  playSyntheticSound(soundId, masterGainNode, 0.6);
}

function triggerPad(padIndex) {
  // Foca/Seleciona o Pad que foi clicado para abrir seus controles grandes
  STATE.selectedPadIndex = padIndex;
  
  const padData = STATE.loadedPads[padIndex];
  
  if (padData) {
    // 1. Desativar loops e limpar intervalos de todos os outros pads
    STATE.loadedPads.forEach((pad, index) => {
      if (index !== padIndex && pad && pad.isLoop) {
        pad.isLoop = false;
        if (pad.intervalId) {
          clearInterval(pad.intervalId);
          pad.intervalId = null;
        }
      }
    });

    // 2. Parar qualquer som que esteja ativamente tocando no momento (reprodução monofônica)
    activeNodesMap.forEach((activeData) => {
      if (activeData.timeoutId) {
        clearTimeout(activeData.timeoutId);
      }
      activeData.sources.forEach(src => {
        try { src.stop(); } catch(e) {}
      });
    });
    activeNodesMap.clear();
  }

  renderPads();
  renderPadEditor();

  if (!padData) return;

  const ctx = initAudioContext();
  
  // Dar feedback luminoso de pulsação ativo no Pad
  const padNode = document.querySelector(`[data-pad-index="${padIndex}"]`);
  const ledNode = document.getElementById(`led-${padIndex}`);
  
  if (padNode && ledNode) {
    padNode.classList.add('pad-glow-active', 'border-pink-500');
    ledNode.classList.remove('bg-neutral-600');
    ledNode.classList.add('bg-pink-500');

    setTimeout(() => {
      padNode.classList.remove('pad-glow-active', 'border-pink-500');
      ledNode.classList.remove('bg-pink-500');
      ledNode.classList.add('bg-neutral-600');
    }, 150);
  }

  // Toca som sintetizado passando o volume personalizado do Pad e recebendo duração real
  const playData = playSyntheticSound(padData.id, masterGainNode, padData.volume);
  const sources = playData.sources;
  const duration = playData.duration;
  
  // Atualiza dinamicamente a duração do pad carregado com o valor real
  padData.duration = duration;

  // Guardar referências estruturadas caso queira parar individualmente
  if (sources && sources.length > 0) {
    const timeoutId = setTimeout(() => {
      activeNodesMap.delete(padIndex);
    }, duration * 1000);

    activeNodesMap.set(padIndex, { sources, timeoutId });
  }
}

async function loadPreset() {
  for (let i = 0; i < 16; i++) {
    const soundId = DEMO_PRESET[i];
    const sound = SOUNDS_DATABASE.find(s => s.id === soundId);
    
    // Limpar loops anteriores de segurança
    if (STATE.loadedPads[i] && STATE.loadedPads[i].intervalId) {
      clearInterval(STATE.loadedPads[i].intervalId);
    }

    STATE.loadedPads[i] = {
      id: sound.id,
      name: sound.name,
      category: sound.category,
      duration: sound.duration,
      volume: 1.0,
      isLoop: false,
      intervalId: null
    };

    // Pré-carrega os arquivos físicos de áudio na inicialização
    preloadAudio(sound);
  }
  STATE.selectedPadIndex = 0; // foca no primeiro
  renderPads();
  renderPadEditor();
  showToast('Demo Carregada', '16 sons distribuídos na sua mesa de pads!', 'emerald');
}

// Escuta de teclado físico do PC
window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (KEY_MAPPINGS[key] !== undefined) {
    // Ignora se o usuário estiver focando em uma caixa de digitação (busca)
    if (document.activeElement.tagName === 'INPUT') return;
    
    event.preventDefault();
    triggerPad(KEY_MAPPINGS[key]);
  }
});

// Parar todas as reproduções de áudio e loops de uma vez
document.getElementById('btn-stop-all').addEventListener('click', () => {
  // Para todos os agendadores de Loop
  STATE.loadedPads.forEach((pad, index) => {
    if (pad && pad.isLoop) {
      pad.isLoop = false;
      if (pad.intervalId) {
        clearInterval(pad.intervalId);
        pad.intervalId = null;
      }
    }
  });

  // Silencia as fontes em reprodução imediata
  activeNodesMap.forEach((activeData) => {
    if (activeData.timeoutId) {
      clearTimeout(activeData.timeoutId);
    }
    activeData.sources.forEach(src => {
      try { src.stop(); } catch(e) {}
    });
  });
  activeNodesMap.clear();

  renderPads();
  renderPadEditor();
  showToast('Silenciado', 'Todos os sons e loops ativos foram interrompidos!', 'rose');
});


// Restaurar preset pelo botão
document.getElementById('btn-demo').addEventListener('click', loadPreset);

function showToast(title, message, color = 'cyan') {
  const toast = document.getElementById('toast');
  const toastTitle = document.getElementById('toast-title');
  const toastMessage = document.getElementById('toast-message');
  const toastIconBg = document.getElementById('toast-icon-bg');
  const toastIcon = document.getElementById('toast-icon');

  // Configurar cores da notificação
  if (color === 'emerald') {
    toastIconBg.className = 'p-2 rounded-lg bg-emerald-500/20 text-emerald-400';
    toastIcon.className = 'fa-solid fa-circle-check';
  } else if (color === 'rose') {
    toastIconBg.className = 'p-2 rounded-lg bg-rose-500/20 text-rose-400';
    toastIcon.className = 'fa-solid fa-circle-exclamation';
  } else if (color === 'amber') {
    toastIconBg.className = 'p-2 rounded-lg bg-amber-500/20 text-amber-400';
    toastIcon.className = 'fa-solid fa-rotate';
  } else {
    toastIconBg.className = 'p-2 rounded-lg bg-cyan-500/20 text-cyan-400';
    toastIcon.className = 'fa-solid fa-sliders';
  }

  toastTitle.textContent = title;
  toastMessage.textContent = message;

  // Animação de entrada
  toast.classList.remove('translate-y-20', 'opacity-0');
  toast.classList.add('translate-y-0', 'opacity-100');

  // Fechar automaticamente
  setTimeout(() => {
    toast.classList.remove('translate-y-0', 'opacity-100');
    toast.classList.add('translate-y-20', 'opacity-0');
  }, 3500);
}

const tabMixer = document.getElementById('tab-trigger-mixer');
const tabGallery = document.getElementById('tab-trigger-gallery');
const secMixer = document.getElementById('section-mixer');
const secGallery = document.getElementById('section-gallery');

tabMixer.addEventListener('click', () => {
  tabMixer.className = "py-3 border-b-2 border-cyan-500 text-cyan-400 flex items-center justify-center gap-2";
  tabGallery.className = "py-3 border-b-2 border-transparent text-neutral-400 flex items-center justify-center gap-2";
  secMixer.classList.remove('hidden');
  secGallery.classList.add('hidden', 'lg:block');
});

tabGallery.addEventListener('click', () => {
  tabGallery.className = "py-3 border-b-2 border-cyan-500 text-cyan-400 flex items-center justify-center gap-2";
  tabMixer.className = "py-3 border-b-2 border-transparent text-neutral-400 flex items-center justify-center gap-2";
  secGallery.classList.remove('hidden', 'lg:block');
  secMixer.classList.add('hidden');
});

// Sistema de Filtros da Galeria
const filterButtons = document.querySelectorAll('.filter-btn');
filterButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    filterButtons.forEach(b => {
      b.className = "filter-btn bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-[11px] sm:text-xs font-bold px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-lg transition-colors";
    });
    btn.className = "filter-btn active bg-cyan-600 hover:bg-cyan-500 text-white text-[11px] sm:text-xs font-bold px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-lg transition-colors";
    
    const category = btn.dataset.category;
    const searchVal = document.getElementById('search-sounds').value;
    renderGallery(category, searchVal);
  });
});

// Filtro pela Barra de Busca (tempo real)
document.getElementById('search-sounds').addEventListener('input', (e) => {
  const activeBtn = document.querySelector('.filter-btn.active');
  const category = activeBtn ? activeBtn.dataset.category : 'all';
  renderGallery(category, e.target.value);
});

// Inicialização ao carregar a página
window.onload = function() {
  renderPads();
  renderGallery();
  loadPreset();
};
