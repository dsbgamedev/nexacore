<%@ page language="java" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8"%>
<%@ taglib prefix="c" uri="jakarta.tags.core" %>
<%@ page import="model.Usuario" %>
<%
    String ctx = request.getContextPath();
    Usuario usuarioCtrl = (Usuario) session.getAttribute("usuarioLogado");
    String loginUsuarioAtual = "";
    if (usuarioCtrl != null) {
        try {
            loginUsuarioAtual = usuarioCtrl.getUsername();
        } catch (Exception ignored) {
        }
    }
%>
<c:if test="${empty sessionScope.usuarioLogado}">
    <c:redirect url="${pageContext.request.contextPath}/LoginServlet?message=session_expired"/>
</c:if>
<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>NexaCore - Dashboard de Garantias</title>
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet">
    <link href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css" rel="stylesheet">
    <link rel="stylesheet" href="<%=ctx%>/assets/css/global.css">
    <link rel="stylesheet" href="<%=ctx%>/assets/css/layout.css">
    <link rel="stylesheet" href="<%=ctx%>/assets/css/menu.css">
    <link rel="stylesheet" href="<%=ctx%>/assets/css/dashboard-garantias.css">
</head>
<body class="nexacore-layout"
      data-app-context-path="<%=ctx%>"
      data-id-filial="${empty sessionScope.idFilialAtiva ? '' : sessionScope.idFilialAtiva}"
      data-usuario-logado="<%=loginUsuarioAtual != null ? loginUsuarioAtual : ""%>">
    <jsp:include page="/WEB-INF/jsp/layout/sidebar.jsp" />

    <main id="main-content" class="nexacore-main">
        <jsp:include page="/WEB-INF/jsp/layout/topbar.jsp" />

        <div class="container-fluid py-4">
            <!-- Cabeçalho -->
            <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
                <div>
                    <h4 class="mb-1 fw-bold">Dashboard de Garantias</h4>
                    <small class="text-muted">Resumo estatístico, distribuição de SLA, envelhecimento e andamento recente</small>
                </div>
                <div class="d-flex flex-wrap align-items-center gap-2">
                    <button type="button" id="btnAtualizarDashboard" class="btn btn-outline-secondary d-flex align-items-center gap-1">
                        <i class="bi bi-arrow-clockwise"></i> Atualizar
                    </button>
                    <a href="<%=ctx%>/GarantiaServlet" class="btn btn-primary d-flex align-items-center gap-1">
                        <i class="bi bi-table"></i> Controle de Garantias
                    </a>
                </div>
            </div>

            <!-- 5 KPIs -->
            <div class="row g-3 mb-4 row-cols-1 row-cols-sm-2 row-cols-xl-5">
                <div class="col">
                    <div class="card shadow-sm h-100 gar-kpi-card kpi-ativos" data-sla-filter="ATIVOS">
                        <div class="card-body">
                            <div class="text-muted small">Processos Ativos</div>
                            <div id="dashKpiAtivos" class="fs-4 fw-bold mt-1">0</div>
                        </div>
                    </div>
                </div>
                <div class="col">
                    <div class="card shadow-sm h-100 gar-kpi-card kpi-urgente" data-sla-filter="URGENTE_15">
                        <div class="card-body">
                            <div class="text-muted small">Urgente +15 Dias</div>
                            <div id="dashKpiUrgente15" class="fs-4 fw-bold text-danger mt-1">0</div>
                        </div>
                    </div>
                </div>
                <div class="col">
                    <div class="card shadow-sm h-100 gar-kpi-card kpi-sem-data" data-sla-filter="SEM_DATA">
                        <div class="card-body">
                            <div class="text-muted small">Sem Data</div>
                            <div id="dashKpiSemData" class="fs-4 fw-bold text-warning mt-1">0</div>
                        </div>
                    </div>
                </div>
                <div class="col">
                    <div class="card shadow-sm h-100 gar-kpi-card kpi-concluido" data-sla-filter="CONCLUIDO">
                        <div class="card-body">
                            <div class="text-muted small">Concluídos</div>
                            <div id="dashKpiConcluidos" class="fs-4 fw-bold text-success mt-1">0</div>
                        </div>
                    </div>
                </div>
                <div class="col">
                    <div class="card shadow-sm h-100 gar-kpi-card kpi-urgente" data-sla-filter="RECUSADO">
                        <div class="card-body">
                            <div class="text-muted small">Recusados / Cancelados</div>
                            <div id="dashKpiRecusados" class="fs-4 fw-bold text-danger mt-1">0</div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Gráficos -->
            <div class="row g-3 mb-4">
                <div class="col-lg-4">
                    <div class="card shadow-sm h-100">
                        <div class="card-header bg-white d-flex justify-content-between align-items-center fw-semibold">
                            <span>Distribuição por SLA</span>
                            <span class="badge rounded-pill bg-dark" id="badgeTotalSla">0 total</span>
                        </div>
                        <div class="card-body">
                            <div class="gar-chart-box">
                                <canvas id="chartSla"></canvas>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="col-lg-4">
                    <div class="card shadow-sm h-100">
                        <div class="card-header bg-white fw-semibold">Andamento por Etapa</div>
                        <div class="card-body">
                            <div class="gar-chart-box">
                                <canvas id="chartEtapas"></canvas>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="col-lg-4">
                    <div class="card shadow-sm h-100">
                        <div class="card-header bg-white fw-semibold">Envelhecimento (Dias sem atualização)</div>
                        <div class="card-body">
                            <div class="gar-chart-box">
                                <canvas id="chartAging"></canvas>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Resumo por Planejamento e Fornecedor -->
            <div class="row g-3 mb-4">
                <div class="col-lg-6">
                    <div class="card shadow-sm h-100">
                        <div class="card-header bg-white d-flex justify-content-between align-items-start">
                            <div>
                                <div class="fw-semibold">Resumo por Planejamento</div>
                                <small class="text-muted">Participação por sigla na filial selecionada</small>
                            </div>
                            <i class="bi bi-diagram-3 text-primary"></i>
                        </div>
                        <div class="card-body" id="containerResumoPlanejamento">
                            <div class="text-center py-3 text-muted">Carregando...</div>
                        </div>
                    </div>
                </div>
                <div class="col-lg-6">
                    <div class="card shadow-sm h-100">
                        <div class="card-header bg-white d-flex justify-content-between align-items-start">
                            <div>
                                <div class="fw-semibold">Top Fornecedores</div>
                                <small class="text-muted">Volume, taxa de conclusão e taxa de recusa/cancelamento</small>
                            </div>
                            <i class="bi bi-truck text-secondary"></i>
                        </div>
                        <div class="table-responsive">
                            <table class="table table-hover align-middle mb-0 gar-top-fornecedores">
                                <thead class="table-light">
                                    <tr>
                                        <th>Fornecedor</th>
                                        <th class="text-center">Volume</th>
                                        <th class="text-center">Ativos</th>
                                        <th>Taxa Conclusão</th>
                                        <th>Taxa Recusa</th>
                                    </tr>
                                </thead>
                                <tbody id="tbodyTopFornecedores">
                                    <tr><td colspan="5" class="text-center py-3 text-muted">Carregando...</td></tr>
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Top Clientes e Alertas Críticos -->
            <div class="row g-3 mb-4">
                <div class="col-lg-6">
                    <div class="card shadow-sm h-100">
                        <div class="card-header bg-white d-flex justify-content-between align-items-start">
                            <div>
                                <div class="fw-semibold">Top Clientes</div>
                                <small class="text-muted">Volume, ativos, taxa de conclusão e recusa/cancelamento</small>
                            </div>
                            <i class="bi bi-people text-secondary"></i>
                        </div>
                        <div class="table-responsive">
                            <table class="table table-hover align-middle mb-0 gar-top-clientes">
                                <thead class="table-light">
                                    <tr>
                                        <th>Cliente</th>
                                        <th class="text-center">Volume</th>
                                        <th class="text-center">Ativos</th>
                                        <th>Taxa Conclusão</th>
                                        <th>Taxa Recusa</th>
                                    </tr>
                                </thead>
                                <tbody id="tbodyTopClientes">
                                    <tr><td colspan="5" class="text-center py-3 text-muted">A carregar...</td></tr>
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>

                <div class="col-lg-6">
                    <div class="card shadow-sm h-100">
                        <div class="card-header bg-white d-flex justify-content-between align-items-start">
                            <div>
                                <div class="fw-semibold">Alertas Críticos</div>
                                <small class="text-muted">Ativos com +15 dias ou sem data para cobrança imediata</small>
                            </div>
                            <span class="badge rounded-pill bg-danger" id="badgeAlertasCriticos">0</span>
                        </div>
                        <div class="table-responsive">
                            <table class="table table-hover align-middle mb-0">
                                <thead class="table-light">
                                    <tr>
                                        <th>Processo</th>
                                        <th>Fornecedor / Cliente</th>
                                        <th>Dias</th>
                                        <th>SLA</th>
                                        <th class="text-end">Ações</th>
                                    </tr>
                                </thead>
                                <tbody id="tbodyAlertasCriticos">
                                    <tr><td colspan="5" class="text-center py-3 text-muted">A carregar...</td></tr>
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
            
            <!-- Andamento Recente -->
            <div class="card shadow-sm">
                <div class="card-header bg-white d-flex flex-wrap justify-content-between align-items-center gap-3 py-3">
                    <div>
                        <div class="fw-semibold fs-6">Andamento Recente de Garantias</div>
                        <small id="dashResumoTotal" class="text-muted">Carregando...</small>
                    </div>
                    <div class="gar-dash-controls">
                        <select id="dashFiltroSla" class="form-select form-select-sm gar-dash-select" aria-label="Filtrar por SLA">
                            <option value="TODOS">Todos os SLA</option>
                            <option value="ATIVOS">Ativos</option>
                            <option value="NO_PRAZO">No prazo</option>
                            <option value="URGENTE_15">Urgente +15 dias</option>
                            <option value="SEM_DATA">Sem data</option>
                            <option value="CONCLUIDO">Concluído</option>
                            <option value="RECUSADO">Recusado / Cancelado</option>
                        </select>
                        <div class="input-group input-group-sm gar-dash-search">
                            <span class="input-group-text bg-white"><i class="bi bi-search"></i></span>
                            <input type="search" id="dashBusca" class="form-control" placeholder="Buscar fornecedor, NF, plan...">
                        </div>
                    </div>
                </div>
                <div class="table-responsive">
                    <table class="table table-hover align-middle mb-0">
                        <thead class="table-light">
                            <tr>
                                <th class="gar-sortable" data-sort="id">ID <i class="bi bi-arrow-down-up"></i></th>
                                <th class="gar-sortable" data-sort="planejamento">Planej. <i class="bi bi-arrow-down-up"></i></th>
                                <th class="gar-sortable" data-sort="fornecedor">Fornecedor <i class="bi bi-arrow-down-up"></i></th>
                                <th class="gar-sortable" data-sort="nfTicket">NF / Ticket <i class="bi bi-arrow-down-up"></i></th>
                                <th class="gar-sortable" data-sort="etapa">Etapa Atual <i class="bi bi-arrow-down-up"></i></th>
                                <th class="gar-sortable" data-sort="ultimaAtualizacao">Últ. Atualização <i class="bi bi-arrow-down-up"></i></th>
                                <th class="gar-sortable" data-sort="dataEntrega">Entrega (Aud.) <i class="bi bi-arrow-down-up"></i></th>
                                <th class="gar-sortable" data-sort="diasSemAtualizacao">Dias <i class="bi bi-arrow-down-up"></i></th>
                                <th class="gar-sortable" data-sort="sla">SLA <i class="bi bi-arrow-down-up"></i></th>
                                <th class="gar-sortable" data-sort="responsavel">Responsável <i class="bi bi-arrow-down-up"></i></th>
                                <th class="text-end">Ações</th>
                            </tr>
                        </thead>
                        <tbody id="tbodyAndamentoRecente">
                            <tr><td colspan="11" class="text-center py-4 text-muted">Carregando...</td></tr>
                        </tbody>
                    </table>
                </div>
                <div class="card-footer bg-white d-flex flex-wrap justify-content-between align-items-center gap-2 py-2 px-3">
                    <small id="dashPaginacaoInfo" class="text-muted">Página 1 de 1</small>
                    <div class="btn-group btn-group-sm" role="group" aria-label="Paginação">
                        <button type="button" class="btn btn-outline-secondary" id="btnDashPagAnterior" disabled>Anterior</button>
                        <button type="button" class="btn btn-outline-secondary" id="btnDashPagProxima" disabled>Próxima</button>
                    </div>
                </div>
            </div>
        </div>

        <jsp:include page="/WEB-INF/jsp/layout/footer.jsp" />
    </main>

    <!-- Modal Histórico (somente leitura) -->
    <div class="modal fade" id="modalHistorico" tabindex="-1" aria-hidden="true">
        <div class="modal-dialog modal-lg modal-dialog-scrollable">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title" id="modalHistoricoTitulo">Histórico de Cobranças</h5>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Fechar"></button>
                </div>
                <div class="modal-body" id="listaHistoricoGarantia"></div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Fechar</button>
                </div>
            </div>
        </div>
    </div>

    <script src="<%=ctx%>/assets/js/global-branding.js" defer></script>
    <script src="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/js/bootstrap.bundle.min.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.3/dist/chart.umd.min.js"></script>
    <script src="<%=ctx%>/assets/js/modal-service.js"></script>
    <script src="<%=ctx%>/assets/js/menu.js"></script>
    <script src="<%=ctx%>/assets/js/dashboard-garantias.js"></script>
</body>
</html>