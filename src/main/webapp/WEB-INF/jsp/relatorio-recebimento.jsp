<%@ page language="java" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8"%>
<%@ taglib prefix="c" uri="jakarta.tags.core" %>
<%@ taglib prefix="fn" uri="jakarta.tags.functions" %>
<%@ page import="model.Usuario" %>
<%
    String ctx = request.getContextPath();
    Usuario usuarioLogado = (Usuario) session.getAttribute("usuarioLogado");
    String loginUsuario = "";
    if (usuarioLogado != null) {
        try { loginUsuario = usuarioLogado.getUsername(); } catch (Exception ignored) {}
    }
%>
<c:if test="${empty sessionScope.usuarioLogado}">
    <c:redirect url="/LoginServlet?message=session_expired"/>
</c:if>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>NexaCore - Relatório de Recebimento</title>
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
    <link href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css" rel="stylesheet">
    <link rel="stylesheet" href="<%=ctx%>/assets/css/global.css">
    <link rel="stylesheet" href="<%=ctx%>/assets/css/layout.css">
    <link rel="stylesheet" href="<%=ctx%>/assets/css/menu.css">
    <link rel="stylesheet" href="<%=ctx%>/assets/css/relatorio-recebimento.css">
</head>
<body class="nexacore-layout"
      data-app-context-path="<%=ctx%>"
      data-id-filial="${empty sessionScope.idFilialAtiva ? (empty filiaisPermitidas ? 6 : filiaisPermitidas[0].idFilial) : sessionScope.idFilialAtiva}"
      data-usuario-logado="<%=loginUsuario%>">
    <jsp:include page="/WEB-INF/jsp/layout/sidebar.jsp" />

    <main id="main-content" class="nexacore-main">
        <jsp:include page="/WEB-INF/jsp/layout/topbar.jsp" />

        <div class="container-fluid py-4">
            <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                <div>
                    <h4 class="mb-1 fw-bold">Relatório de Controle de Recebimento</h4>
                    <small id="relMetaSubtitulo" class="text-muted">
                        Consolidado por filial, direção, tipo e conferência detalhada
                    </small>
                </div>
                <div class="d-flex flex-wrap gap-2 no-print">
                    <button type="button" id="btnImprimirRelatorio" class="btn btn-dark d-flex align-items-center gap-1">
                        <i class="bi bi-printer"></i> Imprimir
                    </button>
                    <a href="<%=ctx%>/ResumoRecebimentoServlet" class="btn btn-outline-secondary">
                        <i class="bi bi-bar-chart"></i> Resumo
                    </a>
                    <a href="<%=ctx%>/ControleRecebimentoServlet" class="btn btn-outline-primary">
                        <i class="bi bi-table"></i> Controle
                    </a>
                </div>
            </div>

            <div id="relAlertContainer" class="no-print"></div>

            <div class="card shadow-sm mb-4 no-print">
                <div class="card-body row g-2 align-items-end">
                    <div class="col-md-2">
                        <label class="form-label small fw-semibold" for="relFilial">Filial / Escopo</label>
                        <select id="relFilial" class="form-select form-select-sm">
                            <c:choose>
                                <c:when test="${not empty filiaisPermitidas}">
                                    <c:if test="${podeConsolidarTodas and fn:length(filiaisPermitidas) > 1}">
                                        <option value="TODAS">Todas as filiais (Rede)</option>
                                    </c:if>
                                    <c:forEach var="f" items="${filiaisPermitidas}">
                                        <option value="${f.idFilial}"
                                                <c:if test="${sessionScope.idFilialAtiva == f.idFilial}">selected</c:if>>
                                            ${f.origemCodigo} - ${f.sufixo}
                                        </option>
                                    </c:forEach>
                                </c:when>
                                <c:otherwise>
                                    <option value="${empty sessionScope.idFilialAtiva ? 6 : sessionScope.idFilialAtiva}">
                                        Filial ativa
                                    </option>
                                </c:otherwise>
                            </c:choose>
                        </select>
                    </div>
                    <div class="col-md-2">
                        <label class="form-label small fw-semibold" for="relDataInicio">Data Início</label>
                        <input type="date" id="relDataInicio" class="form-control form-control-sm">
                    </div>
                    <div class="col-md-2">
                        <label class="form-label small fw-semibold" for="relDataFim">Data Fim</label>
                        <input type="date" id="relDataFim" class="form-control form-control-sm">
                    </div>
                    <div class="col-md-2">
                        <label class="form-label small fw-semibold" for="relCriterioData">Critério Data</label>
                        <select id="relCriterioData" class="form-select form-select-sm">
                            <option value="LANCAMENTO">Lançamento</option>
                            <option value="RECEBIDA">Recebida</option>
                            <option value="EMISSAO">Emissão</option>
                        </select>
                    </div>
                    <div class="col-md-2">
                        <label class="form-label small fw-semibold" for="relStatus">Status</label>
                        <select id="relStatus" class="form-select form-select-sm">
                            <option value="ATIVOS">Finalizados / Pendentes</option>
                            <option value="TODOS">Todos</option>
                            <option value="FINALIZADO">Finalizado</option>
                            <option value="PENDENTE">Pendente</option>
                            <option value="CANCELADO">Cancelado</option>
                        </select>
                    </div>
                    <div class="col-md-2 d-flex gap-2">
                        <button type="button" id="btnGerarRelatorio" class="btn btn-primary btn-sm w-100">Gerar</button>
                    </div>
                </div>
            </div>

            <div class="row g-3 mb-4 row-cols-1 row-cols-sm-2 row-cols-xl-4">
                <div class="col">
                    <div class="card shadow-sm rel-kpi recebida h-100">
                        <div class="card-body">
                            <div class="small text-muted fw-semibold">RECEBIDAS</div>
                            <div id="relKpiRecebidasQtd" class="fs-5 fw-bold mt-1">0 notas</div>
                            <div id="relKpiRecebidasVlr" class="small text-primary fw-semibold">R$ 0,00</div>
                        </div>
                    </div>
                </div>
                <div class="col">
                    <div class="card shadow-sm rel-kpi emitida h-100">
                        <div class="card-body">
                            <div class="small text-muted fw-semibold">EMITIDAS</div>
                            <div id="relKpiEmitidasQtd" class="fs-5 fw-bold mt-1">0 notas</div>
                            <div id="relKpiEmitidasVlr" class="small fw-semibold rel-kpi-emitida-vlr">R$ 0,00</div>
                        </div>
                    </div>
                </div>
                <div class="col">
                    <div class="card shadow-sm rel-kpi ativo h-100">
                        <div class="card-body">
                            <div class="small text-muted fw-semibold">VALOR OPERACIONAL ATIVO</div>
                            <div id="relKpiAtivoVlr" class="fs-5 fw-bold text-success mt-1">R$ 0,00</div>
                            <div id="relKpiSemFoto" class="small text-muted">Sem foto: 0</div>
                        </div>
                    </div>
                </div>
                <div class="col">
                    <div class="card shadow-sm rel-kpi cancelado h-100">
                        <div class="card-body">
                            <div class="small text-muted fw-semibold">CANCELADOS (FORA DO ATIVO)</div>
                            <div id="relKpiCanceladosQtd" class="fs-5 fw-bold text-danger mt-1">0 notas</div>
                            <div id="relKpiCanceladosVlr" class="small text-danger">R$ 0,00</div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card shadow-sm mb-4">
                <div class="card-header bg-white fw-semibold">1. Resumo por Filial</div>
                <div class="table-responsive">
                    <table class="table table-sm table-hover align-middle mb-0">
                        <thead class="table-light">
                            <tr>
                                <th>Filial</th>
                                <th class="text-center">Notas</th>
                                <th class="text-center">Itens</th>
                                <th class="text-end">Valor Ativo (R$)</th>
                                <th class="text-center">Pendentes</th>
                                <th class="text-center">Cancelados</th>
                            </tr>
                        </thead>
                        <tbody id="tbodyRelFiliais">
                            <tr><td colspan="6" class="text-center py-3 text-muted">Aguardando consulta...</td></tr>
                        </tbody>
                    </table>
                </div>
            </div>

            <div class="card shadow-sm mb-4">
                <div class="card-header bg-white fw-semibold">2. Consolidado por Direção, Tipo e Planejamento</div>
                <div class="table-responsive">
                    <table class="table table-sm table-hover align-middle mb-0">
                        <thead class="table-light">
                            <tr>
                                <th>Direção</th>
                                <th>Tipo</th>
                                <th>Planejamento</th>
                                <th class="text-center">Notas</th>
                                <th class="text-center">Itens</th>
                                <th class="text-end">Valor Ativo (R$)</th>
                            </tr>
                        </thead>
                        <tbody id="tbodyRelConsolidado">
                            <tr><td colspan="6" class="text-center py-3 text-muted">Aguardando consulta...</td></tr>
                        </tbody>
                    </table>
                </div>
            </div>

            <div class="card shadow-sm">
                <div class="card-header bg-white d-flex justify-content-between align-items-center">
                    <span class="fw-semibold">3. Detalhamento para Conferência</span>
                    <small id="relDetalheCount" class="text-muted">0 registro(s)</small>
                </div>
                <div class="table-responsive">
                    <table class="table table-sm table-hover align-middle mb-0">
                        <thead class="table-light">
                            <tr>
                                <th>ID</th>
                                <th>Filial</th>
                                <th>Tipo</th>
                                <th>Planej.</th>
                                <th>Parceiro</th>
                                <th>Nº Nota</th>
                                <th>Data</th>
                                <th class="text-end">Qtd</th>
                                <th class="text-end">Valor (R$)</th>
                                <th>Status</th>
                                <th class="text-center">Fotos</th>
                            </tr>
                        </thead>
                        <tbody id="tbodyRelItens">
                            <tr><td colspan="11" class="text-center py-3 text-muted">Aguardando consulta...</td></tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </div>

        <jsp:include page="/WEB-INF/jsp/layout/footer.jsp" />
    </main>

    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"></script>
    <script src="<%=ctx%>/assets/js/global-branding.js" defer></script>
    <script src="${pageContext.request.contextPath}/assets/js/modal-service.js"></script> 
    <script src="<%=ctx%>/assets/js/menu.js"></script>
    <script src="<%=ctx%>/assets/js/relatorio-recebimento.js"></script>
</body>
</html>