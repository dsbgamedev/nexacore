<%@ page language="java" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8"%>
<%@ taglib prefix="c" uri="jakarta.tags.core" %>
<%@ page import="model.Usuario" %>
<%
    String ctx = request.getContextPath();
    Usuario usuarioResumo = (Usuario) session.getAttribute("usuarioLogado");
    String loginUsuarioResumo = "";
    int idFilialAtual = 6;
    if (usuarioResumo != null) {
        try {
            loginUsuarioResumo = usuarioResumo.getUsername();
        } catch (Exception ignored) {
        }
    }
    try {
        Object filialAttr = session.getAttribute("idFilialAtiva");
        if (filialAttr != null) {
            idFilialAtual = Integer.parseInt(String.valueOf(filialAttr));
        }
    } catch (Exception ignored) {
    }
%>
<c:if test="${empty sessionScope.usuarioLogado}">
    <c:redirect url="${pageContext.request.contextPath}/LoginServlet?message=session_expired"/>
</c:if>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <title>NexaCore - Resumo de Recebimento</title>
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
    <link href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.css" rel="stylesheet">
    <link rel="stylesheet" href="<%=ctx%>/assets/css/global.css">
    <link rel="stylesheet" href="<%=ctx%>/assets/css/layout.css">
    <link rel="stylesheet" href="<%=ctx%>/assets/css/menu.css">
    <link rel="stylesheet" href="<%=ctx%>/assets/css/resumo-recebimento.css">
</head>
<body class="nexacore-layout"
      data-app-context-path="<%=ctx%>"
      data-id-filial="<%=idFilialAtual%>"
      data-usuario-logado="<%=loginUsuarioResumo != null ? loginUsuarioResumo : ""%>">
    <jsp:include page="/WEB-INF/jsp/layout/sidebar.jsp" />

    <main id="main-content" class="nexacore-main">
        <jsp:include page="/WEB-INF/jsp/layout/topbar.jsp" />

        <div class="resumo-container p-4">
            <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
                <div>
                    <h1 class="h4 fw-bold mb-1">Dashboard de Movimentações — Resumo Total &amp; Resumo Diário</h1>
                    <p class="text-muted small mb-0">Consolidado por direção, tipo de movimentação e data de referência na filial</p>
                </div>
                <div class="d-flex gap-2 align-items-center">
                    <span id="filtroAtivoBadge" class="badge text-bg-primary d-none"></span>
                    <button type="button" id="btnLimparFiltroLinha" class="btn btn-sm btn-outline-secondary d-none">
                        Limpar filtro da linha
                    </button>
                    <a href="<%=ctx%>/ControleRecebimentoServlet" class="btn btn-sm btn-outline-primary">
                        <i class="bi bi-clipboard-check"></i> Controle de Recebimento
                    </a>
                </div>
            </div>

            <!-- FILTRO DE PERÍODO (1º DIA DO MÊS ATÉ HOJE) -->
            <div class="card resumo-panel mb-4">
                <div class="card-body py-3">
                    <div class="row g-2 align-items-end">
                        <div class="col-sm-6 col-md-3">
                            <label for="resumoDataInicio" class="form-label small fw-semibold mb-1">Data Início</label>
                            <input type="date" id="resumoDataInicio" class="form-control form-control-sm">
                        </div>
                        <div class="col-sm-6 col-md-3">
                            <label for="resumoDataFim" class="form-label small fw-semibold mb-1">Data Fim</label>
                            <input type="date" id="resumoDataFim" class="form-control form-control-sm">
                        </div>
                        <div class="col-sm-12 col-md-6 d-flex flex-wrap gap-2">
                            <button type="button" id="btnFiltrarPeriodo" class="btn btn-sm btn-dark">
                                <i class="bi bi-funnel"></i> Filtrar
                            </button>
                            <button type="button" id="btnMesAtual" class="btn btn-sm btn-outline-secondary">
                                <i class="bi bi-calendar-check"></i> Mês Atual
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <!-- 4 CARDS SUPERIORES -->
            <div class="row g-3 mb-4">
                <div class="col-md-3">
                    <div class="card resumo-kpi-card kpi-recebidas h-100">
                        <div class="card-body">
                            <div class="kpi-label text-primary">TOTAL RECEBIDAS</div>
                            <div class="kpi-value mt-2" id="cardQtdRecebidas">0 notas</div>
                            <div class="kpi-sub text-primary mt-1" id="cardValorRecebidas">R$ 0,00</div>
                        </div>
                    </div>
                </div>
                <div class="col-md-3">
                    <div class="card resumo-kpi-card kpi-emitidas h-100">
                        <div class="card-body">
                            <div class="kpi-label text-purple">TOTAL EMITIDAS</div>
                            <div class="kpi-value mt-2" id="cardQtdEmitidas">0 notas</div>
                            <div class="kpi-sub text-purple mt-1" id="cardValorEmitidas">R$ 0,00</div>
                        </div>
                    </div>
                </div>
                <div class="col-md-3">
                    <div class="card resumo-kpi-card kpi-geral h-100">
                        <div class="card-body">
                            <div class="kpi-label text-secondary">TOTAL GERAL NO PERÍODO</div>
                            <div class="kpi-value mt-2" id="cardQtdGeral">0 notas</div>
                            <div class="kpi-sub text-dark mt-1" id="cardValorGeral">R$ 0,00</div>
                        </div>
                    </div>
                </div>
                <div class="col-md-3">
                    <div class="card resumo-kpi-card kpi-diario h-100">
                        <div class="card-body">
                            <div class="kpi-label text-success" id="cardLabelDiario">RESUMO DIÁRIO</div>
                            <div class="kpi-value mt-2" id="cardQtdDia">0 notas</div>
                            <div class="kpi-sub text-success mt-1" id="cardValorDia">R$ 0,00</div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- DUAS COLUNAS: RESUMO TOTAL (ESQUERDA) + RESUMO DIÁRIO (DIREITA) -->
            <div class="row g-4 mb-4">
                <div class="col-lg-7">
                    <div class="card resumo-panel h-100">
                        <div class="card-body">
                            <div class="d-flex justify-content-between align-items-center mb-3">
                                <h2 class="h6 fw-bold text-uppercase mb-0">
                                    RESUMO TOTAL DAS MOVIMENTAÇÕES <span class="text-muted fw-normal">(CLIQUE NA LINHA PARA FILTRAR)</span>
                                </h2>
                            </div>
                            <div class="table-responsive">
                                <table class="table table-sm resumo-table align-middle mb-0">
                                    <thead>
                                        <tr>
                                            <th>Tipo de Movimentação</th>
                                            <th class="text-end">Qtd</th>
                                            <th class="text-end">Valor Total</th>
                                        </tr>
                                    </thead>
                                    <tbody id="corpoResumoTotal">
                                        <tr>
                                            <td colspan="3" class="text-center py-4 text-muted">Carregando...</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="col-lg-5">
                    <div class="card resumo-panel h-100">
                        <div class="card-body">
                            <h2 class="h6 fw-bold text-uppercase mb-3">RESUMO DIÁRIO (DATA ANALISADA)</h2>

                            <div class="d-flex flex-wrap gap-2 align-items-center bg-light p-2 rounded border mb-3">
                                <label for="filtroDataDiaria" class="small fw-semibold mb-0">Data:</label>
                                <input type="date" id="filtroDataDiaria" class="form-control form-control-sm resumo-date-input">
                                <button type="button" id="btnHojeDiario" class="btn btn-sm btn-outline-secondary">Hoje</button>
                                <button type="button" id="btnFiltrarDiario" class="btn btn-sm btn-dark">Filtrar</button>
                            </div>

                            <div class="table-responsive">
                                <table class="table table-sm resumo-table align-middle mb-0">
                                    <thead>
                                        <tr>
                                            <th>Movimentação no Dia</th>
                                            <th class="text-end">Qtd</th>
                                            <th class="text-end">Valor</th>
                                        </tr>
                                    </thead>
                                    <tbody id="corpoResumoDiario">
                                        <tr>
                                            <td colspan="3" class="text-center py-4 text-muted">Carregando...</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- FAIXA INFERIOR EXPLICATIVA -->
            <div class="card resumo-panel">
                <div class="card-body">
                    <div class="small fw-bold text-uppercase text-muted mb-3">
                        COMO O DASHBOARD UNIFICA RESUMO TOTAL + RESUMO DIÁRIO SEM FÓRMULAS DUPLICADAS
                    </div>
                    <div class="row g-3">
                        <div class="col-md-3">
                            <div class="resumo-step-box">
                                <div class="fw-semibold small mb-1">1. Base Única</div>
                                <div class="text-muted small">Lê a mesma tabela <code>controle_recebimento_nota</code> da filial ativa.</div>
                            </div>
                        </div>
                        <div class="col-md-3">
                            <div class="resumo-step-box">
                                <div class="fw-semibold small mb-1">2. Resumo Total</div>
                                <div class="text-muted small">Agrupa por direção e tipo com subtotais de recebidas, emitidas e geral.</div>
                            </div>
                        </div>
                        <div class="col-md-3">
                            <div class="resumo-step-box">
                                <div class="fw-semibold small mb-1">3. Resumo Diário</div>
                                <div class="text-muted small">Filtra pela data selecionada (padrão: data atual) sem alterar os totais gerais.</div>
                            </div>
                        </div>
                        <div class="col-md-3">
                            <div class="resumo-step-box">
                                <div class="fw-semibold small mb-1">4. Filtro por Linha</div>
                                <div class="text-muted small">Clicar em uma linha filtra o tipo e a direção no resumo da tela.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
        <jsp:include page="/WEB-INF/jsp/layout/footer.jsp" />
    </main>

    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"></script>
    <script src="<%=ctx%>/assets/js/global-branding.js" defer></script>
    <script src="<%=ctx%>/assets/js/menu.js" defer></script>
    <script src="<%=ctx%>/assets/js/resumo-recebimento.js" defer></script>
</body>
</html>