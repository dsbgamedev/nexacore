<%@ page language="java" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8"%>
<%@ taglib prefix="c" uri="jakarta.tags.core" %>

<!-- TOPBAR -->
<header class="nexacore-topbar">
    <button id="sidebarToggle" class="btn-toggle"><i class="bi bi-list"></i></button>

    <div class="topbar-right d-flex align-items-center gap-3">
        <!-- DATA E HORA EM TEMPO REAL -->
        <div class="topbar-clock d-none d-md-flex align-items-center text-muted small" title="Data e hora do sistema">
            <i class="bi bi-clock me-1"></i>
            <span id="topbar-data-hora">--/--/---- --:--:--</span>
        </div>

        <!-- SINO DE ALERTAS / TAREFAS A FAZER -->
        <div class="dropdown">
            <div id="btnNotificacoesTarefas"
                 class="topbar-icon-badge"
                 data-bs-toggle="dropdown"
                 data-bs-auto-close="outside"
                 aria-expanded="false"
                 role="button"
                 title="Tarefas e alertas pendentes">
                <i class="bi bi-bell"></i>
                <span id="badge-alertas-tarefas" class="badge-count" style="display: none;">0</span>
            </div>

            <div class="dropdown-menu dropdown-menu-end shadow-sm p-0"
                 aria-labelledby="btnNotificacoesTarefas"
                 style="width: 340px; max-height: 400px; overflow-y: auto;">
                <div class="d-flex justify-content-between align-items-center px-3 py-2 border-bottom bg-light">
                    <strong class="small">Tarefas a Fazer</strong>
                    <span id="resumo-alertas-tarefas" class="badge bg-primary-subtle text-primary rounded-pill">0</span>
                </div>
                <div id="lista-alertas-tarefas" class="list-group list-group-flush small">
                    <div class="text-center text-muted py-3">Nenhuma tarefa pendente no momento.</div>
                </div>
            </div>
        </div>

        <div class="topbar-icon-badge" title="Ajuda">
            <i class="bi bi-question-circle"></i>
        </div>

        <div class="topbar-branch-selector d-flex align-items-center">
            <i class="bi bi-building-check me-1"></i>
            <span class="me-2">Filial Atual:</span>
            <select id="selectUnidadeAtiva" class="form-select form-select-sm w-auto d-inline-block">
                <c:forEach var="unidade" items="${sessionScope.usuarioLogado.unidadesPermitidasObjetos}">
                    <option value="${unidade.id}" ${unidade.id == sessionScope.usuarioLogado.unidadeAtivaId ? 'selected' : ''}>
                        ${unidade.nome}
                    </option>
                </c:forEach>
            </select>
        </div>
    </div>
</header>