/* =========================================
   FoodLoop - script.js
   Lógica principal do site
   ========================================= */

// ===== UTILIDADES =====

function getAlimentos() {
  return JSON.parse(localStorage.getItem('foodloop_alimentos')) || [];
}

function salvarAlimentos(lista) {
  localStorage.setItem('foodloop_alimentos', JSON.stringify(lista));
}

function getEstoque() {
  return JSON.parse(localStorage.getItem('foodloop_estoque')) || [];
}

function getUsuario() {
  return localStorage.getItem('foodloop_user') || null;
}

function getTipoUsuario() {
  return localStorage.getItem('foodloop_user_tipo') || null;
}

// Calcula dias restantes até a validade
function diasParaValidade(dataValidade) {
  const hoje = new Date();
  hoje.setHours(0,0,0,0);
  const validade = new Date(dataValidade + 'T00:00:00');
  const diff = Math.round((validade - hoje) / (1000 * 60 * 60 * 24));
  return diff;
}

// Formata data para exibição
function formatarData(data) {
  if (!data) return '—';
  const [ano, mes, dia] = data.split('-');
  return `${dia}/${mes}/${ano}`;
}

// Emoji por tipo de alimento
function emojiAlimento(nome) {
  const n = nome.toLowerCase();
  if (/p[aã]o|bisc|bolacha|bolo/.test(n)) return '🍞';
  if (/fruta|ma[çc]a|banana|laranja|manga|uva|melo[aã]|abacaxi/.test(n)) return '🍎';
  if (/leite|iogurte|queijo|manteiga/.test(n)) return '🥛';
  if (/carne|frango|peixe|ovo/.test(n)) return '🥩';
  if (/arroz|feij[aã]o|macarr[aã]o|massas/.test(n)) return '🍚';
  if (/vegetal|legume|cenoura|batata|alface|tomate|cebola/.test(n)) return '🥦';
  if (/refrigerante|suco|bebida|\'agua/.test(n)) return '🧃';
  if (/chocolate|doce|a[çc][uú]car/.test(n)) return '🍫';
  return '🥡';
}

// ===== SAUDAÇÃO NO HEADER =====

function exibirSaudacao() {
  const userArea = document.getElementById('user-area');
  if (!userArea) return;

  const usuario = getUsuario();
  const tipo = getTipoUsuario();

  if (usuario) {
    let botaoExtra = '';
    if (tipo === 'doador') {
      botaoExtra = `<a href="cadastro-alimento.html" class="btn-nav-verde">➕ Adicionar Alimento</a>`;
    }
    userArea.innerHTML = `
      <span class="saudacao">Olá, ${usuario}! 👋</span>
      ${botaoExtra}
      <button onclick="sair()" style="background:none;border:1px solid #e5e7eb;padding:0.4rem 0.9rem;border-radius:50px;cursor:pointer;font-size:0.85rem;color:#6b7280;font-family:'Nunito',sans-serif;">Sair</button>
    `;
  } else {
    userArea.innerHTML = `<a href="cadastro.html" class="btn-nav-destaque">Entrar / Cadastrar</a>`;
  }
}

function sair() {
  localStorage.removeItem('foodloop_user');
  localStorage.removeItem('foodloop_user_tipo');
  window.location.reload();
}

// ===== CARREGAR ALIMENTOS NA PÁGINA INICIAL =====

function carregarAlimentos() {
  const lista = document.getElementById('lista-alimentos');
  if (!lista) return;

  const alimentos = getAlimentos();
  const hoje = new Date();
  hoje.setHours(0,0,0,0);

  // Filtrar só os que não venceram ou que vencem hoje
  const disponiveis = alimentos.filter(a => {
    if (!a.validade) return true;
    const dias = diasParaValidade(a.validade);
    return dias >= 0;
  });

  if (disponiveis.length === 0) {
    lista.innerHTML = `
      <div class="empty-state">
        <span class="empty-icon">🍃</span>
        <h3>Nenhum alimento disponível ainda</h3>
        <p>Seja o primeiro a cadastrar um alimento para doação!</p>
        <br>
        <a href="cadastro-alimento.html" class="btn-adicionar-alimento">➕ Cadastrar Alimento</a>
      </div>
    `;
    return;
  }

  lista.innerHTML = disponiveis.map(a => {
    const dias = diasParaValidade(a.validade);
    let validadeClass = 'validade';
    let validadeTexto = `Válido até ${formatarData(a.validade)}`;

    if (dias === 0) {
      validadeClass = 'validade vencendo';
      validadeTexto = '⚡ Vence hoje!';
    } else if (dias <= 3) {
      validadeClass = 'validade vencendo';
      validadeTexto = `⚠️ Vence em ${dias} dia(s)`;
    } else if (dias <= 7) {
      validadeClass = 'validade';
      validadeTexto = `✅ ${dias} dias restantes`;
    }

    const emoji = emojiAlimento(a.nome);

    return `
      <div class="card-alimento">
        <div class="card-alimento-img">${emoji}</div>
        <div class="info">
          <h3>${a.nome}</h3>
          <p>👤 <strong>${a.doador || 'Anônimo'}</strong></p>
          <p>📍 ${a.local || 'Não informado'}</p>
          ${a.quantidade ? `<p>📦 Quantidade: ${a.quantidade}</p>` : ''}
          <p class="${validadeClass}">${validadeTexto}</p>
          ${a.categoria ? `<span class="tag-categoria">${a.categoria}</span>` : ''}
        </div>
      </div>
    `;
  }).join('');
}

// ===== BUSCA COM IA =====

async function buscarComIA(query) {
  const resultados = document.getElementById('resultados-busca');
  if (!resultados) return;

  resultados.innerHTML = `<div class="resultado-ia">🔍 Buscando "${query}" com IA...</div>`;

  const alimentos = getAlimentos();
  const disponiveis = alimentos.filter(a => {
    if (!a.validade) return true;
    return diasParaValidade(a.validade) >= 0;
  });

  // Busca local primeiro
  const termos = query.toLowerCase().split(/\s+/);
  const encontradosLocais = disponiveis.filter(a => {
    const texto = `${a.nome} ${a.doador || ''} ${a.local || ''} ${a.categoria || ''}`.toLowerCase();
    return termos.some(t => texto.includes(t));
  });

  try {
    const resposta = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 400,
        messages: [{
          role: 'user',
          content: `Você é um assistente do FoodLoop, plataforma de doação de alimentos. 
          O usuário buscou: "${query}".
          Alimentos disponíveis no sistema: ${JSON.stringify(disponiveis.map(a => a.nome))}.
          Responda em português, de forma breve e útil (máximo 3 frases):
          1. Se houver alimentos compatíveis na lista, mencione quais.
          2. Dê uma dica sobre como aproveitar ou conservar esse tipo de alimento.
          3. Se não houver correspondências, sugira o que o usuário pode fazer.`
        }]
      })
    });

    const data = await resposta.json();
    const textoIA = data.content?.[0]?.text || '';

    let html = '';

    if (encontradosLocais.length > 0) {
      html += `<div class="resultado-ia">
        🧠 <strong>IA diz:</strong> ${textoIA}
        <hr style="margin:1rem 0;border:none;border-top:1px solid #e5e7eb;">
        <strong>Encontrado no sistema:</strong><br>
        ${encontradosLocais.map(a => `• <strong>${a.nome}</strong> — ${a.local || ''} (${formatarData(a.validade)})`).join('<br>')}
      </div>`;
    } else {
      html = `<div class="resultado-ia">🧠 <strong>IA diz:</strong> ${textoIA || 'Não encontrei esse alimento no sistema agora, mas você pode cadastrar um alimento disponível para ajudar quem precisa!'}</div>`;
    }

    resultados.innerHTML = html;

  } catch (err) {
    // Fallback sem IA
    if (encontradosLocais.length > 0) {
      resultados.innerHTML = `<div class="resultado-ia">
        <strong>Encontrado no sistema:</strong><br>
        ${encontradosLocais.map(a => `• <strong>${a.nome}</strong> — ${a.local || ''} (${formatarData(a.validade)})`).join('<br>')}
      </div>`;
    } else {
      resultados.innerHTML = `<div class="resultado-ia">Nenhum alimento encontrado para "<strong>${query}</strong>". Tente outro termo ou <a href="cadastro-alimento.html">cadastre um alimento</a>.</div>`;
    }
  }
}

// Inicializar busca
function inicializarBusca() {
  const btn = document.getElementById('btn-busca');
  const input = document.getElementById('busca');
  if (!btn || !input) return;

  btn.addEventListener('click', () => {
    const query = input.value.trim();
    if (query) buscarComIA(query);
  });

  input.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      const query = input.value.trim();
      if (query) buscarComIA(query);
    }
  });
}

// ===== INICIALIZAÇÃO =====
document.addEventListener('DOMContentLoaded', function () {
  exibirSaudacao();
  carregarAlimentos();
  inicializarBusca();
});
