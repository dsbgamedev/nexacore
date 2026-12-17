// Armazena os equipamentos selecionados para envio (Chave: idEquipamento, Valor: Objeto do Equipamento)
let equipamentosSelecionadosMap = new Map();
// Variável global para armazenar os dados correntes da tabela e permitir a ordenação/filtro
let listaGlobalEquipamentos = [];
let listaBaseEquipamentos = [];
let colunaAtualOrdenacao = '';
let ordemCrescente = true;
let paginaAtual = 1;
const itensPorPagina = 15;

function normalizarTextoBusca(valor) {
    if (valor === null || valor === undefined) return '';
    return String(valor)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
}

function resolverContextPathDetalhes() {
    if (typeof contextPath !== 'undefined' && typeof contextPath === 'string') {
        return contextPath.replace(/\/+$/, '');
    }
    if (typeof window.APP_CONTEXT_PATH === 'string') {
        return window.APP_CONTEXT_PATH.replace(/\/+$/, '');
    }
    const attr = document.body?.dataset?.appContextPath || document.body?.dataset?.contextPath;
    if (attr !== undefined) {
        return attr.replace(/\/+$/, '');
    }
    const path = window.location.pathname;
    const match = path.match(/^\/([^\/]+)\/(?:[A-Za-z0-9_-]*Servlet|api\/|WEB-INF\/)/);
    return match ? `/${match[1]}` : '';
}

function aplicarFiltroLocalColunas(lista, termoBusca) {
    const termo = normalizarTextoBusca(termoBusca);
    if (!termo) return [...lista];

    return lista.filter(eq => {
        const campos = [
            eq.idSistema,
            eq.patrimonio,
            eq._produtoNormalizado,
            eq.codigoCatalogo,
            eq.idProduto,
            eq.produtoNome,
            eq.nomeIdentificador,
            eq._origemNormalizada,
            eq.origemNome,
            eq.origemCodigo,
            eq.usuarioAtual,
            eq._departamentoNormalizado,
            eq.nomeDepartamento,
            eq.statusAtual,
            eq.statusNome,
            eq.situacaoAtual,
            eq.situacaoNome,
            eq.numeroSerie
        ];
        return campos.some(campo => normalizarTextoBusca(campo).includes(termo));
    });
}

document.addEventListener("DOMContentLoaded", async function() {
    const inputBuscaGlobal = document.getElementById("busca-global");

    if (inputBuscaGlobal) {
        let timerBusca;
        inputBuscaGlobal.addEventListener("input", function() {
            clearTimeout(timerBusca);
            timerBusca = setTimeout(() => {
                paginaAtual = 1;
                if (listaBaseEquipamentos.length > 0) {
                    listaGlobalEquipamentos = aplicarFiltroLocalColunas(listaBaseEquipamentos, inputBuscaGlobal.value);
                    renderizarTabelaEquipamentos(listaGlobalEquipamentos);
                } else if (typeof pesquisarEquipamentos === 'function') {
                    pesquisarEquipamentos();
                }
            }, 250);
        });

        inputBuscaGlobal.addEventListener("keypress", function(e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                paginaAtual = 1;
                if (typeof pesquisarEquipamentos === 'function') {
                    pesquisarEquipamentos();
                }
            }
        });
    }

    const btnBuscaGlobal = document.getElementById("btn-busca-global");
    if (btnBuscaGlobal) {
        btnBuscaGlobal.addEventListener("click", function() {
            paginaAtual = 1;
            if (typeof pesquisarEquipamentos === 'function') {
                pesquisarEquipamentos();
            }
        });
    }

    // 1. Definir a data de hoje por padrão (caso exista na tela)
    const hoje = new Date().toISOString().split('T')[0];
    const inputDataEnvio = document.getElementById("dataEnvio");
    if (inputDataEnvio) {
        inputDataEnvio.value = hoje;
    }

    // 2. Carregar os selects de Filtros da Tela de Consulta dinamicamente antes da pesquisa inicial
    await Promise.all([
        carregarFiltroFiliais(),
        carregarFiltroDepartamentos(),
        carregarFiltroStatus(),
        carregarFiltroSituacao(),
        carregarFiltroTipoProduto()
    ]);

    // Executa a pesquisa inicial já com "Todos" selecionado em Origem (Filial)
    if (typeof pesquisarEquipamentos === 'function') {
        pesquisarEquipamentos();
    }

    // 3. Evento do botão que abre o modal de seleção de equipamentos
    const btnAbrirModal = document.getElementById("btnAbrirModalEquipamentos");
    if (btnAbrirModal) {
        btnAbrirModal.addEventListener("click", function() {
            carregarEquipamentosDisponiveis();
            const modalEl = document.getElementById('modalSelecionarEquipamento');
            if (modalEl) {
                new bootstrap.Modal(modalEl).show();
            }
        });
    }

    // 4. Evento do botão de confirmar seleção dentro do modal (Validando pelo idSistema)
    const btnConfirmarSelecao = document.getElementById("btnConfirmarSelecao");
    if (btnConfirmarSelecao) {
        btnConfirmarSelecao.addEventListener("click", function() {
            const checks = document.querySelectorAll(".check-equip:checked");
            let itensDuplicados = [];
            let primeiraFilialEquipamento = null;

            if (equipamentosSelecionadosMap.size > 0) {
                const primeiroItem = Array.from(equipamentosSelecionadosMap.values())[0];
                primeiraFilialEquipamento = primeiroItem.filialIdPadrao;
            }

            checks.forEach(chk => {
                const eq = JSON.parse(chk.getAttribute("data-json"));
                let filialEq = eq.origemCodigo || eq.idFilialOrigem || eq.filialId || eq.empresaId || eq.idFilial || eq.idEmpresa;
                eq.filialIdPadrao = filialEq;

                if (primeiraFilialEquipamento && filialEq && primeiraFilialEquipamento !== filialEq) {
                    return;
                }

                if (!primeiraFilialEquipamento) {
                    primeiraFilialEquipamento = filialEq;
                }

                let jaExiste = Array.from(equipamentosSelecionadosMap.values()).some(
                    item => item.idSistema === eq.idSistema
                );

                if (jaExiste) {
                    itensDuplicados.push(eq.idSistema);
                } else {
                    equipamentosSelecionadosMap.set(eq.idEquipamento, eq);
                }
            });

            if (itensDuplicados.length > 0) {
                let msg = `O(s) equipamento(s) com o ID de Sistema abaixo já foi(ram) lançado(s) nesta lista de envio:\n\n• ${itensDuplicados.join("\n• ")}`;
                if (typeof ModalService !== 'undefined') {
                    ModalService.warning("Equipamento já adicionado", msg);
                } else {
                    alert(msg);
                }
            }

            atualizarTabelaPrincipalItens();

            const selectOrigem = document.getElementById("origemId");
            if (selectOrigem && primeiraFilialEquipamento) {
                for (let i = 0; i < selectOrigem.options.length; i++) {
                    let optText = selectOrigem.options[i].text;
                    let optVal = selectOrigem.options[i].value;

                    if (optVal == primeiraFilialEquipamento || optText.startsWith(primeiraFilialEquipamento + " -") || optText.includes(primeiraFilialEquipamento)) {
                        selectOrigem.selectedIndex = i;
                        break;
                    }
                }

                if (selectOrigem.value) {
                    selectOrigem.disabled = true;
                    selectOrigem.dispatchEvent(new Event('change'));
                }
            }

            const modalEl = document.getElementById('modalSelecionarEquipamento');
            const modal = bootstrap.Modal.getInstance(modalEl);
            if (modal) modal.hide();
        });
    }

    // 5. Evento de submissão do formulário principal de Envio
    const formEnvio = document.getElementById("formEnvio");
    if (formEnvio) {
        formEnvio.addEventListener("submit", function(e) {
            e.preventDefault();
            const ctx = resolverContextPathDetalhes();

            if (equipamentosSelecionadosMap.size === 0) {
                if (typeof ModalService !== 'undefined') {
                    ModalService.warning("Atenção", "Adicione pelo menos um equipamento ao envio.");
                } else {
                    alert("Adicione pelo menos um equipamento ao envio.");
                }
                return;
            }

            const selectOrigem = document.getElementById("origemId");
            let origemIdValor = null;
            if (selectOrigem) {
                origemIdValor = selectOrigem.value;

                if (!origemIdValor && equipamentosSelecionadosMap.size > 0) {
                    const primeiroEq = Array.from(equipamentosSelecionadosMap.values())[0];
                    origemIdValor = primeiroEq.origemCodigo || primeiroEq.filialId || primeiroEq.idFilial;
                }
            }

            const payload = {
                dataEnvio: document.getElementById("dataEnvio").value,
                origemId: parseInt(origemIdValor),
                destinoId: parseInt(document.getElementById("destinoId").value),
                responsavel: document.getElementById("responsavel").value,
                transportadora: document.getElementById("transportadora").value,
                codigoRastreio: document.getElementById("codigoRastreio").value,
                numeroNota: document.getElementById("numeroNota") ? document.getElementById("numeroNota").value : null,
                dataPrevisaoEntrega: document.getElementById("dataPrevisao").value,
                observacoes: document.getElementById("observacoes").value,
                equipamentosIds: Array.from(equipamentosSelecionadosMap.keys())
            };

            fetch(`${ctx}/api/envios`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json;charset=UTF-8' },
                body: JSON.stringify(payload)
            })
            .then(res => res.json())
            .then(resposta => {
                if (resposta.sucesso) {
                    if (typeof ModalService !== 'undefined') {
                        ModalService.success("Sucesso", resposta.mensagem).then(() => {
                            window.location.reload();
                        });
                    } else {
                        alert(resposta.mensagem);
                        window.location.reload();
                    }
                } else if (typeof ModalService !== 'undefined') {
                    ModalService.error("Erro", resposta.mensagem);
                } else {
                    alert(resposta.mensagem);
                }
            })
            .catch(err => {
                console.error("Erro:", err);
                if (typeof ModalService !== 'undefined') {
                    ModalService.error("Erro", "Erro de comunicação ao efetuar o envio.");
                } else {
                    alert("Erro de comunicação ao efetuar o envio.");
                }
            });
        });
    }
});

function limparFiltros() {
    const formFiltro = document.getElementById("formFiltroEquipamento");
    if (formFiltro) {
        formFiltro.reset();
    }

    const selOrigem = document.getElementById('filtroOrigem');
    if (selOrigem) {
        selOrigem.value = "todos";
    }

    const selects = ['filtroDepartamento', 'filtroStatus', 'filtroSituacao', 'filtroTipoProduto'];
    selects.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = "";
    });

    const buscaGlobal = document.getElementById("busca-global");
    if (buscaGlobal) {
        buscaGlobal.value = "";
    }

    paginaAtual = 1;
    if (typeof pesquisarEquipamentos === 'function') {
        pesquisarEquipamentos();
    }
}

// FUNÇÕES DE CARREGAMENTO DOS FILTROS DA TELA DE CONSULTA
async function carregarFiltroFiliais() {
    try {
        const select = document.getElementById("filtroOrigem");
        if (!select) return;

        const ctx = resolverContextPathDetalhes();
        const response = await fetch(`${ctx}/api/equipamentos?acaoOrigens=listar-origens`);
        if (response.ok) {
            const filiais = await response.json();

            select.innerHTML = `
                <option value="todos" selected>Todos</option>
            `;

            filiais.forEach(f => {
                const option = document.createElement("option");
                option.value = f.origemCodigo;
                option.textContent = `${f.origemCodigo} - ${f.sufixo || f.nomeEmpresa || ''}`;
                select.appendChild(option);
            });

            select.value = "todos";
        }
    } catch (e) {
        console.error("Erro ao carregar filiais para o filtro:", e);
    }
}

async function carregarFiltroDepartamentos() {
    try {
        const select = document.getElementById("filtroDepartamento");
        if (!select) return;

        const ctx = resolverContextPathDetalhes();
        const response = await fetch(`${ctx}/api/departamentos`);
        if (response.ok) {
            const departamentos = await response.json();
            select.innerHTML = `
                <option value="">Todos os setores...</option>
            `;
            departamentos.forEach(d => {
                const option = document.createElement("option");
                option.value = d.idDepartamento || d.id;
                option.textContent = d.nomeDepartamento || d.nome || d.descricao;
                select.appendChild(option);
            });
        }
    } catch (e) {
        console.error("Erro ao carregar departamentos para o filtro:", e);
    }
}

async function carregarFiltroStatus() {
    try {
        const select = document.getElementById("filtroStatus");
        if (!select) return;

        const ctx = resolverContextPathDetalhes();
        const response = await fetch(`${ctx}/api/status-equipamento`);
        if (response.ok) {
            const listaStatus = await response.json();
            select.innerHTML = `
                <option value="">Selecione...</option>
                <option value="todos">Todos</option>
            `;
            listaStatus.forEach(s => {
                const option = document.createElement("option");
                option.value = s.id;
                option.textContent = s.nome;
                select.appendChild(option);
            });
        }
    } catch (e) {
        console.error("Erro ao carregar status para o filtro:", e);
    }
}

async function carregarFiltroSituacao() {
    try {
        const select = document.getElementById("filtroSituacao");
        if (!select) return;

        const ctx = resolverContextPathDetalhes();
        const response = await fetch(`${ctx}/api/equipamentos/?acaoSituacoes=todas`);
        if (response.ok) {
            const listaSituacao = await response.json();
            select.innerHTML = `
                <option value="">Selecione...</option>
                <option value="todos">Todos</option>
            `;
            listaSituacao.forEach(sit => {
                const option = document.createElement("option");
                option.value = sit.id;
                option.textContent = sit.nome;
                select.appendChild(option);
            });
        }
    } catch (e) {
        console.error("Erro ao carregar situação para o filtro:", e);
    }
}

function montarUrlImagemDetalhes(caminhoImg) {
    if (!caminhoImg) return '';
    const ctx = resolverContextPathDetalhes();
    const limpo = String(caminhoImg).trim().replace(/\\/g, '/');

    if (/^https?:\/\//i.test(limpo)) return limpo;
    if (/^[a-zA-Z]:\//.test(limpo)) return '';

    const semBarra = limpo.replace(/^\/+/, '');
    if (ctx && semBarra.toLowerCase().startsWith(ctx.replace(/^\//, '').toLowerCase() + '/')) {
        return `/${semBarra}`;
    }
    if (semBarra.startsWith('api/imagens/')) {
        return `${ctx}/${semBarra}`;
    }
    return `${ctx}/api/imagens/${semBarra}`;
}

// FUNÇÃO DE VISUALIZAÇÃO DE DETALHES (LUPA)
async function visualizarDetalhesEquipamento(idEquipamento) {
    try {
        const ctx = resolverContextPathDetalhes();
        const response = await fetch(`${ctx}/api/equipamentos?id=${idEquipamento}`);
        if (!response.ok) throw new Error("Erro ao buscar detalhes no servidor.");

        const eq = await response.json();

        const setText = (id, valor) => {
            const el = document.getElementById(id);
            if (el) el.textContent = valor !== null && valor !== undefined && valor !== '' ? valor : '-';
        };

        setText('det-eq-idsistema', eq.idSistema);
        setText('det-eq-patrimonio', eq.patrimonio);
        setText('det-eq-serie', eq.numeroSerie);
        setText('det-eq-nome', eq.nomeIdentificador);

        let origemDetalhe = eq.origemNome || eq.nomeOrigem || eq.filialNome || eq.origemCodigo || '-';
        const selOrigem = document.getElementById('filtroOrigem');
        if (selOrigem && eq.origemCodigo && (!eq.origemNome && !eq.nomeOrigem && !eq.filialNome)) {
            const opt = Array.from(selOrigem.options).find(o => o.value == eq.origemCodigo);
            if (opt && opt.value !== "" && opt.value !== "todos") origemDetalhe = opt.text;
        }
        setText('det-eq-origem', origemDetalhe);

        let deptoDetalhe = eq.nomeDepartamento || eq.departamentoNome || eq.departamentoId || '-';
        const selDepto = document.getElementById('filtroDepartamento');
        if (selDepto && eq.departamentoId && (!eq.nomeDepartamento && !eq.departamentoNome)) {
            const opt = Array.from(selDepto.options).find(o => o.value == eq.departamentoId);
            if (opt && opt.value !== "") deptoDetalhe = opt.text;
        }
        setText('det-eq-departamento', deptoDetalhe);

        setText('det-eq-ip', eq.ipAtual || 'Não possui IP');
        setText('det-eq-usuario', eq.usuarioAtual);

        const statusTexto = eq.statusAtual || eq.statusNome || eq.statusDescricao || (eq.status && eq.status.nome) || '-';
        setText('det-eq-status', statusTexto);

        const situacaoTexto = eq.situacaoAtual || eq.situacaoNome || eq.situacaoDescricao || (eq.situacao && eq.situacao.nome) || '-';
        setText('det-eq-situacao', situacaoTexto);

        setText('det-eq-observacoes', eq.observacoes || 'Nenhuma observação registrada.');

        setText('det-prod-sku', eq.codigoCatalogo || eq.idProduto);
        setText('det-prod-tipo', eq.nomeTipo);
        setText('det-prod-marca', eq.nomeMarca);
        setText('det-prod-modelo', eq.modelo);
        setText('det-prod-detalhes', eq.descricaoDetalhada);

        carregarEspecificacoesDossie(eq.idProduto || eq.produtoId, eq.idEquipamento);

        const containerImg = document.getElementById('det-container-img');
        const imgProduto = document.getElementById('det-img-produto');

        if (containerImg && imgProduto) {
            const caminhoImg = eq.imagemUrl || eq.foto || eq.caminhoImagem;
            const urlImg = montarUrlImagemDetalhes(caminhoImg);
            if (urlImg) {
                imgProduto.src = urlImg;
                containerImg.style.display = 'block';
            } else {
                imgProduto.removeAttribute('src');
                containerImg.style.display = 'none';
            }
        }

        const modalElement = document.getElementById('modalDetalhesEquipamento');
        if (modalElement) {
            const modalInstance = new bootstrap.Modal(modalElement, { backdrop: 'static', keyboard: true });
            modalInstance.show();
        }
    } catch (error) {
        console.error("Erro ao buscar detalhes do equipamento:", error);
        if (typeof ModalService !== 'undefined' && ModalService.error) {
            ModalService.error("Erro", "Não foi possível carregar os detalhes do equipamento.");
        } else {
            alert("Não foi possível carregar os detalhes do equipamento.");
        }
    }
}

function ordenarTabela(propriedade) {
    if (colunaAtualOrdenacao === propriedade) {
        ordemCrescente = !ordemCrescente;
    } else {
        colunaAtualOrdenacao = propriedade;
        ordemCrescente = true;
    }

    if (Array.isArray(listaGlobalEquipamentos) && listaGlobalEquipamentos.length > 0) {
        listaGlobalEquipamentos.sort((a, b) => {
            let valA = extrairValorPropriedade(a, propriedade);
            let valB = extrairValorPropriedade(b, propriedade);

            let valorA = valA !== null && valA !== undefined ? String(valA).toLowerCase().trim() : '';
            let valorB = valB !== null && valB !== undefined ? String(valB).toLowerCase().trim() : '';

            if (!isNaN(valorA) && !isNaN(valorB) && valorA !== '' && valorB !== '') {
                valorA = parseFloat(valorA);
                valorB = parseFloat(valorB);
            }

            if (valorA < valorB) return ordemCrescente ? -1 : 1;
            if (valorA > valorB) return ordemCrescente ? 1 : -1;
            return 0;
        });

        renderizarTabelaEquipamentos(listaGlobalEquipamentos);
    }
}

function extrairValorPropriedade(obj, prop) {
    if (!obj) return '';

    if (prop === 'departamento') {
        return obj._departamentoNormalizado || obj.nomeDepartamento || obj.departamentoNome || '';
    }

    if (prop === 'origem') {
        return obj._origemNormalizada || obj.origemNome || obj.origemCodigo || '';
    }

    if (prop === 'produtoNome') {
        return obj._produtoNormalizado || obj.produtoNome || obj.nomeCatalogo || obj.descricaoProduto || obj.modelo || obj.nomeProduto || obj.produto || '';
    }

    if (prop === 'status') {
        if (typeof obj.status === 'object' && obj.status !== null) return obj.status.nome || obj.status.descricao || '';
        return obj.statusAtual || obj.statusNome || obj.status || '';
    }

    if (prop === 'situacao') {
        if (typeof obj.situacao === 'object' && obj.situacao !== null) return obj.situacao.nome || obj.situacao.descricao || '';
        return obj.situacaoAtual || obj.situacaoNome || obj.situacao || '';
    }

    if (prop === 'nome') {
        return obj.nomeIdentificador || obj.cpu || obj.nome || '';
    }

    if (obj[prop] !== undefined && obj[prop] !== null) {
        return obj[prop];
    }

    return '';
}

async function pesquisarEquipamentos() {
    const tbody = document.getElementById('tabelaEquipamentosBody');
    if (!tbody) return;

    const getVal = (id) => {
        const el = document.getElementById(id);
        if (!el) return '';
        const val = el.value.trim();
        return (val === 'todos' || val === 'TODOS') ? '' : val;
    };

    tbody.innerHTML = '<tr><td colspan="11" class="text-center py-4">Buscando...</td></tr>';

    const selectOrigemEl = document.getElementById('filtroOrigem');
    const valorBrutoOrigem = selectOrigemEl ? selectOrigemEl.value : 'todos';
    const origemVal = (valorBrutoOrigem === 'todos' || !valorBrutoOrigem) ? '' : valorBrutoOrigem;
    const tipoProdutoVal = getVal('filtroTipoProduto');
    const termoBuscaGlobal = getVal('busca-global');

    const params = new URLSearchParams({
        produto: getVal('filtroProduto'),
        tipoProduto: tipoProdutoVal,
        idSistema: getVal('filtroIdSistema'),
        patrimonio: getVal('filtroPatrimonio'),
        serial: getVal('filtroSerial'),
        origem: origemVal,
        departamento: getVal('filtroDepartamento'),
        usuario: getVal('filtroUsuario'),
        status: getVal('filtroStatus'),
        situacao: getVal('filtroSituacao'),
        limite: termoBuscaGlobal ? 500 : 100
    });

    try {
        const ctx = resolverContextPathDetalhes();
        const response = await fetch(`${ctx}/api/equipamentos?${params.toString()}`);

        if (!response.ok) {
            throw new Error(`Erro no servidor: ${response.status}`);
        }

        const data = await response.json();
        const listaBruta = Array.isArray(data) ? data : [];

        const selOrigem = document.getElementById('filtroOrigem');
        const selDepto = document.getElementById('filtroDepartamento');

        listaBaseEquipamentos = listaBruta.map(eq => {
            let deptoTexto = eq.nomeDepartamento || eq.departamentoNome || eq.setorNome || '';
            if (!deptoTexto && typeof eq.departamento === 'object' && eq.departamento !== null) {
                deptoTexto = eq.departamento.nomeDepartamento || eq.departamento.nome || eq.departamento.descricao || '';
            }
            if (!deptoTexto && selDepto && eq.departamentoId) {
                const opt = Array.from(selDepto.options).find(o => o.value == eq.departamentoId);
                if (opt && opt.value !== "") deptoTexto = opt.text;
            }
            eq._departamentoNormalizado = deptoTexto || '-';

            let origemTexto = eq.origemNome || eq.nomeOrigem || eq.filialNome || '';
            if (!origemTexto && selOrigem && eq.origemCodigo) {
                const opt = Array.from(selOrigem.options).find(o => o.value == eq.origemCodigo);
                if (opt && opt.value !== "" && opt.value !== "todos") origemTexto = opt.text;
            }
            eq._origemNormalizada = origemTexto || eq.origemCodigo || '-';

            eq._produtoNormalizado = eq.codigoCatalogo || eq.idProduto || eq.produtoNome || eq.nomeCatalogo || '';

            return eq;
        });

        // Ordenação padrão por ID de Sistema
        listaBaseEquipamentos.sort((a, b) => {
            let idA = a.idSistema || '';
            let idB = b.idSistema || '';
            return idA.localeCompare(idB);
        });

        // Aplica o filtro da barra de pesquisa global em cima de todas as colunas
        listaGlobalEquipamentos = aplicarFiltroLocalColunas(listaBaseEquipamentos, termoBuscaGlobal);

        paginaAtual = 1;
        renderizarTabelaEquipamentos(listaGlobalEquipamentos);

    } catch (error) {
        console.error("Erro na pesquisa:", error);
        tbody.innerHTML = '<tr><td colspan="11" class="text-center text-danger py-4">Erro de comunicação com o servidor.</td></tr>';
    }
}

function renderizarTabelaEquipamentos(data) {
    const tbody = document.getElementById('tabelaEquipamentosBody');
    if (!tbody) return;

    tbody.innerHTML = '';
    const badgeTotal = document.getElementById('totalRegistros');

    if (!data || data.length === 0) {
        tbody.innerHTML = '<tr><td colspan="11" class="text-center text-muted py-4">Nenhum equipamento encontrado.</td></tr>';
        if (badgeTotal) badgeTotal.textContent = "0 registros encontrados";
        atualizarControlesPaginacao(0);
        return;
    }

    if (badgeTotal) badgeTotal.textContent = `${data.length} registro(s) encontrado(s)`;

    const totalItens = data.length;
    const totalPaginas = Math.ceil(totalItens / itensPorPagina) || 1;

    if (paginaAtual > totalPaginas) paginaAtual = totalPaginas;
    if (paginaAtual < 1) paginaAtual = 1;

    const inicio = (paginaAtual - 1) * itensPorPagina;
    const fim = inicio + itensPorPagina;
    const dadosPaginados = data.slice(inicio, fim);

    const selOrigem = document.getElementById('filtroOrigem');
    const selDepto = document.getElementById('filtroDepartamento');

    dadosPaginados.forEach(eq => {
        const statusTexto = eq.statusAtual || eq.statusNome || eq.statusDescricao || (eq.status && eq.status.nome) || 'Ativo';

        const corStatusBanco = (eq.statusCor || (eq.status && eq.status.cor) || '').toLowerCase();
        let badgeStatusClass = "bg-secondary";
        switch (corStatusBanco) {
            case 'green': badgeStatusClass = "bg-success"; break;
            case 'orange': badgeStatusClass = "bg-warning text-dark"; break;
            case 'gray': case 'grey': badgeStatusClass = "bg-secondary text-white"; break;
            case 'black': badgeStatusClass = "bg-dark"; break;
            case 'red': badgeStatusClass = "bg-danger"; break;
            case 'blue': badgeStatusClass = "bg-primary"; break;
            default:
                if (statusTexto === "Em Manutencao" || statusTexto === "Em Manutenção") badgeStatusClass = "bg-warning text-dark";
                else if (statusTexto === "Inativo") badgeStatusClass = "bg-secondary text-white";
                else if (statusTexto === "Baixado") badgeStatusClass = "bg-dark";
                else if (statusTexto === "Ativo" || statusTexto === "Disponível") badgeStatusClass = "bg-success";
                break;
        }

        const corSituacaoBanco = (eq.situacaoCor || (eq.situacao && eq.situacao.cor) || '').toLowerCase();
        let badgeSituacaoClass = "bg-info text-dark";
        switch (corSituacaoBanco) {
            case 'green': badgeSituacaoClass = "bg-success"; break;
            case 'orange': badgeSituacaoClass = "bg-warning text-dark"; break;
            case 'red': badgeSituacaoClass = "bg-danger"; break;
            case 'blue': badgeSituacaoClass = "bg-primary"; break;
            case 'black': badgeSituacaoClass = "bg-dark"; break;
            case 'gray': case 'grey': badgeSituacaoClass = "bg-secondary text-white"; break;
            default:
                badgeSituacaoClass = "bg-info text-dark";
                break;
        }

        let origemTexto = eq._origemNormalizada || eq.origemNome || eq.nomeOrigem || eq.filialNome || eq.origemCodigo || '-';
        if (selOrigem && eq.origemCodigo && origemTexto === String(eq.origemCodigo)) {
            const opt = Array.from(selOrigem.options).find(o => o.value == eq.origemCodigo);
            if (opt && opt.value !== "" && opt.value !== "todos") origemTexto = opt.text;
        }

        let deptoTexto = eq._departamentoNormalizado || eq.nomeDepartamento || eq.departamentoNome || eq.departamentoId || '-';
        if (selDepto && eq.departamentoId && deptoTexto === String(eq.departamentoId)) {
            const opt = Array.from(selDepto.options).find(o => o.value == eq.departamentoId);
            if (opt && opt.value !== "") deptoTexto = opt.text;
        }

        const situacaoTexto = eq.situacaoAtual || eq.situacaoNome || eq.situacaoDescricao || (eq.situacao && eq.situacao.nome) || '-';
        const sitId = eq.situacaoId !== undefined ? Number(eq.situacaoId) : (eq.situacao ? Number(eq.situacao.id) : 0);

        const eAguardandoEnvio = situacaoTexto.toLowerCase().includes('aguardando envio');
        const bloqueado = (sitId === 3 || sitId === 8 || eAguardandoEnvio);
        const ehDisponivel = (sitId === 1) || (situacaoTexto.toLowerCase().includes('disponível') && !situacaoTexto.toLowerCase().includes('uso'));

        const emManutencaoAssistência = (sitId === 6 || situacaoTexto.toLowerCase().includes('assistência') || situacaoTexto.toLowerCase().includes('manutenção'));

        const idStatusChamadoAtual = eq.idStatusChamado !== undefined ? Number(eq.idStatusChamado) : Number(eq.statusChamadoId || 0);
        const statusTextoChamado = (eq.statusChamado || '').toLowerCase();

        const temChamadoAtivo = (idStatusChamadoAtual >= 1 && idStatusChamadoAtual <= 5) ||
                                statusTextoChamado.includes('aberto') ||
                                statusTextoChamado.includes('andamento') ||
                                statusTextoChamado.includes('análise') ||
                                statusTextoChamado.includes('atendimento');

        const deveOcultarEditar = (emManutencaoAssistência && temChamadoAtivo);
        const ctx = resolverContextPathDetalhes();

        let acoesHtml = `
            <button type="button" class="btn btn-sm btn-outline-secondary me-1" title="Visualizar" onclick="visualizarDetalhesEquipamento(${eq.idEquipamento})">
                <i class="fas fa-search"></i>
            </button>
        `;

        if (bloqueado) {
            acoesHtml += `
                <span class="badge bg-warning text-dark" title="Operação bloqueada para esta situação">Bloqueado</span>
            `;
        } else {
            if (!deveOcultarEditar && (typeof permissaoEditarEquipamento === 'undefined' || permissaoEditarEquipamento)) {
                acoesHtml += `
                    <a href="${ctx}/CadastrarEquipamentoServlet?id=${eq.idEquipamento}&autorizado=true" class="btn btn-sm btn-outline-primary me-1" title="Editar">
                        <i class="fas fa-pen"></i>
                    </a>
                `;
            }

            if (ehDisponivel && (typeof permissaoExcluirEquipamento === 'undefined' || permissaoExcluirEquipamento)) {
                acoesHtml += `
                    <button type="button" class="btn btn-sm btn-outline-danger me-1" title="Excluir" onclick="confirmarExclusaoEquipamento(${eq.idEquipamento})">
                        <i class="fas fa-trash-alt"></i>
                    </button>
                `;
            }
        }

        const ID_SITUACAO_EM_USO = 2;
        const ehEmUso = (sitId === ID_SITUACAO_EM_USO) || (situacaoTexto.toLowerCase().includes('em uso'));
        const codigoOrigemAtual = eq.origemCodigo ? parseInt(eq.origemCodigo) : 0;
        const ehMatriz161 = (codigoOrigemAtual === 161);

        if (ehEmUso && !ehMatriz161) {
            acoesHtml += `
                <button type="button" class="btn btn-sm btn-outline-warning ms-1" title="Iniciar Devolução" onclick="iniciarDevolucao(${eq.idEquipamento})">
                    <i class="fas fa-undo"></i>
                </button>
            `;
        }

        const row = `<tr>
            <td class="fw-bold text-primary" title="${eq.idSistema || ''}">${eq.idSistema || '-'}</td>
            <td title="${eq.patrimonio || ''}">${eq.patrimonio || '-'}</td>
            <td title="${eq.codigoCatalogo || eq.idProduto || ''}">${eq.codigoCatalogo || eq.idProduto || '-'}</td>
            <td title="${eq.nomeIdentificador || ''}">${eq.nomeIdentificador || '-'}</td>
            <td title="${origemTexto}">${origemTexto}</td>
            <td title="${eq.usuarioAtual || ''}">${eq.usuarioAtual || '-'}</td>
            <td title="${deptoTexto}">${deptoTexto}</td>
            <td><span class="badge ${badgeStatusClass}" title="${statusTexto}">${statusTexto}</span></td>
            <td><span class="badge ${badgeSituacaoClass}" title="${situacaoTexto}">${situacaoTexto}</span></td>
            <td title="${eq.numeroSerie || ''}">${eq.numeroSerie || '-'}</td>
            <td class="text-center" style="white-space: nowrap;">
                ${acoesHtml}
            </td>
        </tr>`;
        tbody.innerHTML += row;
    });

    atualizarControlesPaginacao(totalItens);
}

function atualizarControlesPaginacao(totalItens) {
    const totalPaginas = Math.ceil(totalItens / itensPorPagina) || 1;
    if (paginaAtual > totalPaginas) paginaAtual = totalPaginas;
    if (paginaAtual < 1) paginaAtual = 1;

    const infoMostrando = document.getElementById('infoPaginacao');
    if (infoMostrando && totalItens > 0) {
        const inicio = (paginaAtual - 1) * itensPorPagina + 1;
        const fim = Math.min(paginaAtual * itensPorPagina, totalItens);
        infoMostrando.textContent = `Mostrando ${inicio} a ${fim} de ${totalItens} registros`;
    } else if (infoMostrando) {
        infoMostrando.textContent = `Mostrando 0 registros`;
    }

    const container = document.getElementById('paginacaoContainer');
    if (!container) return;

    container.innerHTML = '';

    const criarBotaoPagina = (texto, destinoPagina, desativado = false, ativo = false) => {
        const li = document.createElement('li');
        li.className = `page-item ${desativado ? 'disabled' : ''} ${ativo ? 'active' : ''}`;

        const a = document.createElement('a');
        a.className = 'page-link';
        a.href = '#';
        a.innerHTML = texto;

        if (!desativado && !ativo) {
            a.addEventListener('click', (e) => {
                e.preventDefault();
                mudarPagina(destinoPagina);
            });
        } else {
            a.addEventListener('click', (e) => e.preventDefault());
        }

        li.appendChild(a);
        return li;
    };

    container.appendChild(criarBotaoPagina('<i class="fas fa-angle-double-left"></i> Primeira', 1, paginaAtual === 1));
    container.appendChild(criarBotaoPagina('Anterior', paginaAtual - 1, paginaAtual === 1));

    let paginasParaExibir = [];
    if (totalPaginas <= 7) {
        for (let i = 1; i <= totalPaginas; i++) paginasParaExibir.push(i);
    } else if (paginaAtual <= 4) {
        paginasParaExibir = [1, 2, 3, 4, 5, '...', totalPaginas];
    } else if (paginaAtual >= totalPaginas - 3) {
        paginasParaExibir = [1, '...', totalPaginas - 4, totalPaginas - 3, totalPaginas - 2, totalPaginas - 1, totalPaginas];
    } else {
        paginasParaExibir = [1, '...', paginaAtual - 1, paginaAtual, paginaAtual + 1, '...', totalPaginas];
    }

    paginasParaExibir.forEach(p => {
        if (p === '...') {
            const li = document.createElement('li');
            li.className = 'page-item disabled';
            li.innerHTML = `<span class="page-link">...</span>`;
            container.appendChild(li);
        } else {
            container.appendChild(criarBotaoPagina(p, p, false, p === paginaAtual));
        }
    });

    container.appendChild(criarBotaoPagina('Próximo', paginaAtual + 1, paginaAtual >= totalPaginas));
    container.appendChild(criarBotaoPagina('Última <i class="fas fa-angle-double-right"></i>', totalPaginas, paginaAtual >= totalPaginas));
}

function mudarPagina(destino) {
    const totalPaginas = Math.ceil(listaGlobalEquipamentos.length / itensPorPagina);
    paginaAtual = parseInt(destino, 10);

    if (isNaN(paginaAtual) || paginaAtual < 1) paginaAtual = 1;
    if (paginaAtual > totalPaginas) paginaAtual = totalPaginas;

    renderizarTabelaEquipamentos(listaGlobalEquipamentos);
}

function carregarEquipamentosDisponiveis() {
    const urlParams = new URLSearchParams(window.location.search);
    const tipo = urlParams.get('tipo');
    const idEquipamentoDevolucao = urlParams.get('idEquipamento');
    const ctx = resolverContextPathDetalhes();

    const selectOrigem = document.getElementById("origemId");
    let origemCodigoSelecionada = selectOrigem ? selectOrigem.value : "";

    let endpoint = `${ctx}/api/equipamentos?acao=disponiveis-origem`;
    if (origemCodigoSelecionada) {
        endpoint += `&origemCodigo=${origemCodigoSelecionada}`;
    }

    if (tipo === 'devolucao' && idEquipamentoDevolucao) {
        endpoint = `${ctx}/api/equipamentos?id=${idEquipamentoDevolucao}`;
    }

    fetch(endpoint)
        .then(res => res.json())
        .then(data => {
            const tbody = document.getElementById("tabelaModalEquipamentosBody");
            if (!tbody) return;
            tbody.innerHTML = "";

            const lista = Array.isArray(data) ? data : [data];

            if (!lista || lista.length === 0 || !lista[0]) {
                tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-3">Nenhum equipamento disponível encontrado para esta origem.</td></tr>';
                return;
            }

            const listaApenasDisponiveis = lista.filter(eq => {
                const sitTexto = (eq.situacaoAtual || eq.situacaoNome || (eq.situacao && eq.situacao.nome) || '').toLowerCase();

                if (tipo === 'devolucao') {
                    if (idEquipamentoDevolucao) {
                        return eq.idEquipamento == idEquipamentoDevolucao;
                    }
                    return sitTexto.includes("devolução") || sitTexto.includes("devolucao");
                }

                const sitId = eq.situacaoId !== undefined ? eq.situacaoId : (eq.situacao ? eq.situacao.id : null);
                const ehDisponivel = (sitId == 1) || sitTexto.includes("disponível");
                const naoEstaBloqueado = !eq.bloquearOrigem && !eq.origemBloqueada && eq.statusMovimentacao !== 'EM_DESTINO_EXTERNO';

                return ehDisponivel && naoEstaBloqueado;
            });

            if (listaApenasDisponiveis.length === 0) {
                tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-3">Nenhum equipamento com status Disponível encontrado.</td></tr>';
                return;
            }

            listaApenasDisponiveis.forEach(eq => {
                if (!equipamentosSelecionadosMap.has(eq.idEquipamento)) {
                    let nomeCpu = eq.nomeIdentificador || eq.nomeCpu || '-';
                    let produto = eq.produtoNome || eq.nomeProduto || eq.descricaoProduto || eq.nome
                                || (eq.produto ? (eq.produto.nome || eq.produto.descricao || eq.produto.nomeProduto) : null)
                                || (eq.idProduto ? "Produto #" + eq.idProduto : '-');

                    let statusBadge = (tipo === 'devolucao') ? 'Em Devolução' : (eq.statusNome || eq.statusAtual || 'Ativo');
                    let badgeClass = (tipo === 'devolucao') ? 'bg-warning text-dark' : 'bg-success';

                    eq.filialIdPadrao = eq.origemCodigo || eq.idFilialOrigem || eq.filialId || eq.empresaId;

                    let tr = document.createElement("tr");
                    tr.innerHTML = `
                        <td class="text-center"><input type="checkbox" class="form-check-input check-equip" value="${eq.idEquipamento}" data-json='${JSON.stringify(eq)}'></td>
                        <td>${eq.idSistema || '-'}</td>
                        <td>${eq.patrimonio || '-'}</td>
                        <td>${nomeCpu}</td>
                        <td>${produto}</td>
                        <td>${eq.numeroSerie || '-'}</td>
                        <td><span class="badge ${badgeClass}">${statusBadge}</span></td>
                    `;
                    tbody.appendChild(tr);
                }
            });
        })
        .catch(err => console.error("Erro ao carregar equipamentos para seleção:", err));
}

function atualizarTabelaPrincipalItens() {
    const tbody = document.getElementById("corpoTabelaItens");
    if (!tbody) return;
    tbody.innerHTML = "";

    if (equipamentosSelecionadosMap.size === 0) {
        tbody.innerHTML = '<tr id="linhaVazia"><td colspan="7" class="text-center text-muted py-4">Nenhum equipamento adicionado ao envio.</td></tr>';
        return;
    }

    equipamentosSelecionadosMap.forEach((eq, id) => {
        let nomeCpu = eq.nomeIdentificador || eq.nomeCpu || '-';
        let produto = eq.produtoNome || eq.nomeProduto || eq.descricaoProduto || eq.nome
                    || (eq.produto ? (eq.produto.nome || eq.produto.descricao || eq.produto.nomeProduto) : null)
                    || (eq.idProduto ? "Produto #" + eq.idProduto : '-');

        let tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${eq.idSistema || '-'}</td>
            <td>${eq.patrimonio || '-'}</td>
            <td>${nomeCpu}</td>
            <td>${produto}</td>
            <td>${eq.numeroSerie || '-'}</td>
            <td><span class="badge bg-warning text-dark">Aguardando Envio</span></td>
            <td class="text-center">
                <button type="button" class="btn btn-outline-danger btn-sm" onclick="removerItemEnvio(${id})">
                    <i class="fa fa-trash"></i>
                </button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function removerItemEnvio(id) {
    equipamentosSelecionadosMap.delete(id);
    atualizarTabelaPrincipalItens();

    if (equipamentosSelecionadosMap.size === 0) {
        const selectOrigem = document.getElementById("origemId");
        if (selectOrigem) {
            selectOrigem.disabled = false;
            selectOrigem.value = "";
        }
    }
}

async function confirmarExclusaoEquipamento(idEquipamento) {
    const confirmado = await ModalService.confirm(
        "Confirmar Inativação",
        "Deseja realmente inativar este equipamento? Ele sairá da listagem ativa e o histórico será preservado."
    );

    if (confirmado) {
        try {
            const ctx = resolverContextPathDetalhes();
            const response = await fetch(`${ctx}/api/equipamentos?id=${idEquipamento}`, {
                method: 'DELETE'
            });

            const textoResposta = await response.text();
            let resultado = {};

            try {
                resultado = textoResposta ? JSON.parse(textoResposta) : {};
            } catch (e) {
                resultado = { mensagem: textoResposta };
            }

            if (!response.ok) {
                throw new Error(resultado.mensagem || "Não foi possível inativar o equipamento.");
            }

            if (typeof pesquisarEquipamentos === 'function') {
                pesquisarEquipamentos();
            } else {
                location.reload();
            }

            if (typeof ModalService.success === 'function') {
                ModalService.success("Sucesso", resultado.mensagem || "Equipamento inativado com sucesso.");
            }
        } catch (error) {
            console.error("Erro na inativação:", error);
            if (typeof ModalService !== 'undefined' && ModalService.error) {
                ModalService.error("Atenção", error.message);
            } else {
                alert(error.message);
            }
        }
    }
}

async function carregarEspecificacoesDossie(idProduto, idEquipamento) {
    const spanEsp = document.getElementById("det-eq-especificacoes");
    if (!spanEsp) return;

    spanEsp.textContent = "Carregando...";

    try {
        const ctx = resolverContextPathDetalhes();
        let url = `${ctx}/api/campos-especificacao?produtoId=${idProduto}`;
        if (idEquipamento) {
            url += `&equipamentoId=${idEquipamento}`;
        }

        const response = await fetch(url);
        if (response.ok) {
            const campos = await response.json();
            const preenchidos = campos.filter(c => (c.valorPreenchido || c.valor) && (c.valorPreenchido || c.valor).trim() !== "");

            if (preenchidos.length > 0) {
                const listaFormatada = preenchidos.map(c => {
                    const nome = c.nomeCampo || c.nome;
                    const valor = c.valorPreenchido || c.valor;
                    return `<strong>${nome}:</strong> ${valor}`;
                }).join(" | ");

                spanEsp.innerHTML = listaFormatada;
            } else {
                spanEsp.textContent = "Nenhuma especificação preenchida.";
            }
        } else {
            spanEsp.textContent = "Erro ao carregar.";
        }
    } catch (e) {
        console.error("Erro ao buscar especificações:", e);
        spanEsp.textContent = "Erro de comunicação.";
    }
}

async function iniciarDevolucao(idEquipamento) {
    try {
        const ctx = resolverContextPathDetalhes();
        const response = await fetch(`${ctx}/api/envios?acao=iniciarDevolucao`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ equipamentosIds: [idEquipamento] })
        });

        let resposta;
        try {
            resposta = await response.json();
        } catch (e) {
            resposta = { sucesso: false, mensagem: "Erro ao processar resposta do servidor." };
        }

        if (response.ok && resposta.sucesso) {
            window.location.href = `${ctx}/DevolucaoEquipamentoServlet?idEquipamento=${idEquipamento}&tipo=devolucao`;
        } else {
            const mensagemErro = resposta.mensagem || "Você não possui permissão para realizar esta operação.";

            if (typeof ModalService !== 'undefined') {
                if (typeof ModalService.error === 'function') {
                    await ModalService.error("Acesso Negado / Atenção", mensagemErro);
                } else if (typeof ModalService.alert === 'function') {
                    await ModalService.alert("Acesso Negado / Atenção", mensagemErro, "warning");
                } else {
                    alert(mensagemErro);
                }
            } else {
                alert(mensagemErro);
            }
        }
    } catch (err) {
        console.error("Erro ao iniciar devolução:", err);
        if (typeof ModalService !== 'undefined' && typeof ModalService.error === 'function') {
            await ModalService.error("Erro", "Erro de comunicação ao tentar iniciar a devolução.");
        } else {
            alert("Erro de comunicação ao tentar iniciar a devolução.");
        }
    }
}

async function carregarFiltroTipoProduto() {
    const selTipo = document.getElementById('filtroTipoProduto');
    if (!selTipo) return;

    selTipo.innerHTML = '<option value="">Selecione...</option><option value="TODOS">Todos</option>';

    try {
        const ctx = resolverContextPathDetalhes();
        const response = await fetch(`${ctx}/api/produtos/listar-tipos`);
        const tipos = await response.json();

        if (Array.isArray(tipos)) {
            tipos.forEach(t => {
                const id = t.id || t.tipoId || t.idTipoProduto;
                const nome = t.nome || t.descricao;
                if (id !== undefined && nome) {
                    selTipo.innerHTML += `<option value="${id}">${nome}</option>`;
                }
            });
        }
    } catch (error) {
        console.error("Erro ao carregar tipos de produto para o filtro:", error);
    }
}