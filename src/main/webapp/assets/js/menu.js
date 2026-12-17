// ==========================================================
// FUNÇÕES GLOBAIS (Devem ficar fora do DOMContentLoaded)
// ==========================================================

const REGRAS_TAREFAS = [
    {
        chave: 'chamadosVencidos',
        titulo: (qtd) => `${qtd} manutenção(ões) vencida(s)`,
        descricao: 'Chamados com prazo ultrapassado exigem atenção',
        icone: 'bi-calendar-x text-danger',
        rota: '/ConsultaChamadosServlet'
    },
    {
        chave: 'aguardandoRecebimento',
        titulo: (qtd) => `${qtd} movimentação(ões) para receber`,
        descricao: 'Confirmar recebimento na filial ativa',
        icone: 'bi-box-arrow-down text-info',
        rota: '/RecebimentoServlet'
    },
    {
        chave: 'pendentesChamado',
        titulo: (qtd) => `${qtd} equipamento(s) pendente(s) de chamado`,
        descricao: 'Abrir chamado de manutenção',
        icone: 'bi-tools text-warning',
        rota: '/ManutencaoServlet'
    },
    {
        chave: 'emTransito',
        titulo: (qtd) => `${qtd} equipamento(s) em trânsito`,
        descricao: 'Acompanhar envios em andamento',
        icone: 'bi-truck text-primary',
        rota: '/ConsultaEnvioServlet'
    },
	{
	        chave: 'recebimentosPendentes',
	        titulo: (qtd) => `${qtd} recebimento(s) pendente(s)`,
	        descricao: 'Conferir ou finalizar lançamentos pendentes',
	        icone: 'bi-clipboard-check text-warning',
	        rota: '/ControleRecebimentoServlet'
	    }
];

function toggleSidebarMenu(element) {
    const group = element.closest('.sidebar-dropdown-group');
    if (group) {
        group.classList.toggle('collapsed');
    }
}

function abrirModalDetalhesChamado(idChamado) {
    const APP_CONTEXT_PATH = document.body.dataset.appContextPath || '';

    if (typeof listaChamadosGlobal !== 'undefined' && listaChamadosGlobal.length > 0) {
        const chamado = listaChamadosGlobal.find(c => c.idChamado === idChamado);
        if (chamado) {
            abrirModalGerenciarNoDashboard(chamado);
            return;
        }
    }

    fetch(APP_CONTEXT_PATH + '/api/manutencoes/listar')
        .then(res => res.json())
        .then(lista => {
            if (Array.isArray(lista)) {
                const chamado = lista.find(c => c.idChamado === idChamado);
                if (chamado) {
                    abrirModalGerenciarNoDashboard(chamado);
                } else if (typeof Swal !== 'undefined') {
                    Swal.fire('Atenção', 'Chamado não encontrado.', 'warning');
                } else {
                    alert('Chamado não encontrado.');
                }
            }
        })
        .catch(error => {
            console.error('Erro:', error);
            if (typeof Swal !== 'undefined') {
                Swal.fire('Erro', 'Não foi possível carregar os detalhes do chamado.', 'error');
            } else {
                alert('Não foi possível carregar os detalhes do chamado.');
            }
        });
}

function iniciarRelogioTempoReal() {
    const atualizar = () => {
        const agora = new Date();

        const dataHoraFormatada = new Intl.DateTimeFormat('pt-BR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        }).format(agora);

        const elTopbar = document.getElementById('topbar-data-hora');
        if (elTopbar) elTopbar.textContent = dataHoraFormatada;

        const elDashHora = document.getElementById('dashboard-hora-atual');
        if (elDashHora) {
            elDashHora.textContent = new Intl.DateTimeFormat('pt-BR', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit'
            }).format(agora);
        }

        const elDashData = document.getElementById('dashboard-data-extenso');
        if (elDashData) {
            const extenso = new Intl.DateTimeFormat('pt-BR', {
                weekday: 'long',
                day: '2-digit',
                month: 'long',
                year: 'numeric'
            }).format(agora);
            elDashData.textContent = extenso.charAt(0).toUpperCase() + extenso.slice(1);
        }
    };

    atualizar();
    setInterval(atualizar, 1000);
}

function renderizarAlertasTarefas() {
    const cfg = window.NEXACORE_ALERTAS_TAREFAS || {};
    const ctx = cfg.ctx || document.body.dataset.appContextPath || '';

    const tarefas = REGRAS_TAREFAS
        .map(regra => ({ ...regra, qtd: Number(cfg[regra.chave] || 0) }))
        .filter(item => item.qtd > 0)
        .map(item => ({
            titulo: item.titulo(item.qtd),
            descricao: item.descricao,
            icone: item.icone,
            url: `${ctx}${item.rota}`
        }));

    const total = tarefas.length;
    const badge = document.getElementById('badge-alertas-tarefas');
    const resumo = document.getElementById('resumo-alertas-tarefas');
    const lista = document.getElementById('lista-alertas-tarefas');

    if (badge) {
        badge.textContent = total;
        badge.style.display = total > 0 ? '' : 'none';
    }
    if (resumo) resumo.textContent = total;

    if (!lista) return;

    if (total === 0) {
        lista.innerHTML = '<div class="text-center text-muted py-3">Nenhuma tarefa a fazer no momento.</div>';
        return;
    }

    lista.innerHTML = tarefas.map(t => `
        <a href="${t.url}" class="list-group-item list-group-item-action d-flex align-items-start gap-2 py-2">
            <i class="bi ${t.icone} fs-6 mt-1"></i>
            <div>
                <div class="fw-semibold">${t.titulo}</div>
                <div class="text-muted" style="font-size: 0.78rem;">${t.descricao}</div>
            </div>
        </a>
    `).join('');
}
async function sincronizarPendenciasRecebimentoTopbar() {
    const cfg = window.NEXACORE_ALERTAS_TAREFAS = window.NEXACORE_ALERTAS_TAREFAS || {};
    const ctx = cfg.ctx || document.body.dataset.appContextPath || '';

    const selectUnidade = document.getElementById('selectUnidadeAtiva');
    let idFilial = (selectUnidade && selectUnidade.value)
        ? String(selectUnidade.value).trim()
        : String(document.body.dataset.idFilial || '6').trim();

    if (typeof normalizarIdFilial === 'function') {
        idFilial = normalizarIdFilial(idFilial);
    }

    try {
        const resp = await fetch(
            `${ctx}/api/controle-recebimento?acao=pendencias&idFilial=${encodeURIComponent(idFilial)}&_=${Date.now()}`,
            {
                headers: { 'X-Requested-With': 'XMLHttpRequest' },
                cache: 'no-store'
            }
        );
        const data = await resp.json();
        if (!resp.ok) {
            console.warn('Falha ao consultar pendências:', data);
            return;
        }

        const total = Array.isArray(data)
            ? data.length
            : Number(data.total ?? (Array.isArray(data.itens) ? data.itens.length : 0));

        cfg.recebimentosPendentes = total;
        renderizarAlertasTarefas();
    } catch (err) {
        console.error('Erro ao buscar pendências de recebimento para o sininho:', err);
    }
}

function abrirModalGerenciarNoDashboard(chamado) {
    const modalId = document.getElementById('modalIdChamado');
    if (modalId) modalId.value = chamado.idChamado;

    const lblEquip = document.getElementById('modalEquipamento');
    if (lblEquip) lblEquip.innerText = chamado.nomeEquipamento || `Equipamento ID: ${chamado.idEquipamento}`;

    const lblSolicitante = document.getElementById('modalSolicitante');
    if (lblSolicitante) lblSolicitante.innerText = chamado.solicitante || '---';

    const lblData = document.getElementById('modalDataAbertura');
    if (lblData) lblData.innerText = chamado.dataAbertura || '---';

    const txtDesc = document.getElementById('modalDescricao');
    if (txtDesc) txtDesc.value = chamado.descricaoProblema || '';

    const statusInput = document.getElementById('modalStatus');
    if (statusInput) statusInput.value = chamado.nomeStatus || 'Aberto';

    const tecnicoInput = document.getElementById('modalTecnico');
    if (tecnicoInput) tecnicoInput.value = chamado.responsavelTecnico || 'Não atribuído';

    const diagInput = document.getElementById('modalDiagnostico');
    if (diagInput) diagInput.value = chamado.diagnostico || '';

    const solInput = document.getElementById('modalSolucao');
    if (solInput) solInput.value = chamado.solucaoRealizada || '';

    const modalElement = document.getElementById('modalGerenciarChamado');
    if (modalElement) {
        const meuModal = new bootstrap.Modal(modalElement);
        meuModal.show();
    }
}

function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    const body = document.body;

    if (sidebar) sidebar.classList.toggle('sidebar-collapsed');
    if (body) body.classList.toggle('sidebar-is-collapsed');

    const isCollapsed = sidebar ? sidebar.classList.contains('sidebar-collapsed') : false;
    localStorage.setItem('nexacore_sidebar_collapsed', isCollapsed);
}

// ==========================================================
// EVENTOS EXECUTADOS APÓS O CARREGAMENTO DA PÁGINA
// ==========================================================
document.addEventListener('DOMContentLoaded', () => {
    const isCollapsed = localStorage.getItem('nexacore_sidebar_collapsed') === 'true';
    if (isCollapsed) {
        const sidebar = document.getElementById('sidebar');
        if (sidebar) {
            sidebar.classList.add('sidebar-collapsed');
            document.body.classList.add('sidebar-is-collapsed');
        }
    }

    iniciarRelogioTempoReal();
    renderizarAlertasTarefas();
	
	sincronizarPendenciasRecebimentoTopbar();
    setInterval(sincronizarPendenciasRecebimentoTopbar, 60000);

    if (typeof window.initGlobalBranding === 'function') {
        window.initGlobalBranding();
    } else {
        console.warn('initGlobalBranding não encontrado.');
    }

    const APP_CONTEXT_PATH = document.body.dataset.appContextPath || '';
    const inlineMessageContainer = document.getElementById('inlineMessageContainer');

    function displayInlineMessage(message, type) {
        if (!inlineMessageContainer) return;
        inlineMessageContainer.innerHTML = '';
        const p = document.createElement('p');
        p.textContent = message;
        p.className = 'message ' + type;
        inlineMessageContainer.appendChild(p);

        setTimeout(() => {
            p.style.opacity = '0';
            p.style.transition = 'opacity 1s ease-out';
            setTimeout(() => {
                inlineMessageContainer.innerHTML = '';
            }, 1000);
        }, 5000);
    }

    const sessionMessage = document.body.dataset.sessionMessage;
    if (sessionMessage && sessionMessage.trim() !== 'null' && sessionMessage.trim() !== '') {
        displayInlineMessage(sessionMessage, 'warning');
    }

    const selectUnidade = document.getElementById('selectUnidadeAtiva');
    if (selectUnidade) {
        selectUnidade.addEventListener('change', function() {
            const unidadeId = this.value;
            if (typeof Swal !== 'undefined') {
                Swal.fire({
                    title: 'Alterando Unidade...',
                    allowOutsideClick: false,
                    didOpen: () => { Swal.showLoading(); }
                });
            }

            const params = new URLSearchParams();
            params.append('id', unidadeId);

            fetch(`${APP_CONTEXT_PATH}/TrocarUnidadeServlet`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: params.toString()
            })
            .then(response => {
                if (response.ok) {
                    window.location.reload(true);
                } else if (typeof Swal !== 'undefined') {
                    Swal.fire('Erro', 'Não foi possível trocar a unidade.', 'error');
                } else {
                    alert('Erro ao trocar unidade.');
                }
            })
            .catch(error => {
                console.error('Erro:', error);
                if (typeof Swal !== 'undefined') Swal.fire('Erro', 'Erro de conexão.', 'error');
            });
        });
    }

    const urlParams = new URLSearchParams(window.location.search);
    const erroParam = urlParams.get('erro');

    if (erroParam) {
        let mensagem = "Ocorreu um erro na operação.";

        if (erroParam.startsWith('sem_permissao')) {
            mensagem = "Você não possui permissão para acessar esta funcionalidade.";
            const modulo = urlParams.get('modulo');
            if (modulo === 'manutencao_chamados') {
                mensagem = "Seu usuário possui apenas permissão de consulta. O acesso à abertura de chamados está restrito.";
            } else if (erroParam === 'sem_permissao_atributo') {
                mensagem = "Acesso negado! Apenas Super Administradores podem acessar o módulo de atributos.";
            } else if (erroParam === 'sem_permissao_empresa') {
                mensagem = "Acesso negado! Apenas Super Administradores podem acessar o módulo de empresas.";
            }
        } else if (erroParam === 'custom' && urlParams.has('msg')) {
            mensagem = decodeURIComponent(urlParams.get('msg').replace(/\+/g, ' '));
        }

        setTimeout(() => {
            if (typeof ModalService !== 'undefined') {
                ModalService.error("Atenção", mensagem).then(() => {
                    const novaUrl = window.location.pathname;
                    window.history.replaceState({}, document.title, novaUrl);
                });
            } else {
                alert(mensagem);
                const novaUrl = window.location.pathname;
                window.history.replaceState({}, document.title, novaUrl);
            }
        }, 300);
    }

    document.querySelectorAll('.data-formatavel').forEach(td => {
        const textoOriginal = td.textContent.trim();
        if (textoOriginal && textoOriginal.length >= 10) {
            const partes = textoOriginal.substring(0, 10).split('-');
            if (partes.length === 3) {
                const hora = textoOriginal.length > 10 ? textoOriginal.substring(10) : '';
                td.textContent = `${partes[2]}/${partes[1]}/${partes[0]}${hora}`;
            }
        }
    });
});