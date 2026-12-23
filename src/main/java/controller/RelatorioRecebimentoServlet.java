package controller;

import com.google.gson.Gson;
import dao.RelatorioRecebimentoDAO;
import dto.RelatorioRecebimentoDTO;
import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import model.Filial;
import model.Usuario;
import model.enums.PerfilUsuario;

import java.io.IOException;
import java.time.LocalDate;
import java.util.*;

@WebServlet("/RelatorioRecebimentoServlet")
public class RelatorioRecebimentoServlet extends HttpServlet {

    private final Gson gson = new Gson();
    private final RelatorioRecebimentoDAO relatorioDAO = new RelatorioRecebimentoDAO();

    @Override
    protected void doGet(HttpServletRequest req, HttpServletResponse resp)
            throws ServletException, IOException {

        HttpSession session = req.getSession(false);
        Usuario usuario = session != null ? (Usuario) session.getAttribute("usuarioLogado") : null;
        if (usuario == null) {
            resp.sendRedirect(req.getContextPath() + "/LoginServlet?message=session_expired");
            return;
        }

        List<Filial> filiaisPermitidas = carregarFiliaisPermitidas(usuario, session);
        boolean podeConsolidarTodas = usuarioTemPermissaoRede(usuario, session) && filiaisPermitidas.size() > 1;

        String acao = Optional.ofNullable(req.getParameter("acao")).orElse("").trim();
        FiltroRelatorio filtro = lerFiltro(req, session, usuario, filiaisPermitidas, podeConsolidarTodas);

        if ("dados".equalsIgnoreCase(acao)) {
            resp.setContentType("application/json; charset=UTF-8");
            resp.setHeader("Cache-Control", "no-store");

            try {
                RelatorioRecebimentoDTO dto = relatorioDAO.consultar(filtro, safeUsername(usuario));
                resp.getWriter().write(gson.toJson(dto));
            } catch (Exception e) {
                getServletContext().log("Erro ao consultar RelatorioRecebimentoServlet", e);
                resp.setStatus(HttpServletResponse.SC_INTERNAL_SERVER_ERROR);
                Map<String, Object> erro = new LinkedHashMap<>();
                erro.put("ok", false);
                erro.put("mensagem", "Erro ao consultar dados do relatório no banco.");
                erro.put("detalhe", e.getMessage());
                resp.getWriter().write(gson.toJson(erro));
            }
            return;
        }

        req.setAttribute("filtroRelatorio", filtro);
        req.setAttribute("filiaisPermitidas", filiaisPermitidas);
        req.setAttribute("podeConsolidarTodas", podeConsolidarTodas);
        req.getRequestDispatcher("/WEB-INF/jsp/relatorio-recebimento.jsp").forward(req, resp);
    }

    private List<Filial> carregarFiliaisPermitidas(Usuario usuario, HttpSession session) {
        try {
            List<Filial> doBanco = relatorioDAO.listarFiliaisPermitidasUsuario(usuario.getId());
            if (doBanco != null && !doBanco.isEmpty()) {
                return doBanco;
            }
        } catch (Exception e) {
            getServletContext().log("Falha ao consultar usuario_unidades no RelatorioRecebimentoServlet", e);
        }

        List<Filial> fallback = new ArrayList<>();
        Integer ativa = usuario.getUnidadeAtivaId();
        if (ativa == null && session != null && session.getAttribute("idFilialAtiva") != null) {
            try {
                ativa = Integer.parseInt(String.valueOf(session.getAttribute("idFilialAtiva")).trim());
            } catch (NumberFormatException ignored) {
            }
        }
        if (ativa != null && ativa > 0) {
            Filial f = new Filial();
            f.setIdFilial(ativa);
            f.setSufixo(String.valueOf(ativa));
            fallback.add(f);
        }
        return fallback;
    }

    private FiltroRelatorio lerFiltro(
            HttpServletRequest req,
            HttpSession session,
            Usuario usuario,
            List<Filial> filiaisPermitidas,
            boolean podeConsolidarTodas
    ) {
        FiltroRelatorio f = new FiltroRelatorio();
        f.dataInicio = defaultIfBlank(req.getParameter("dataInicio"), primeiroDiaMesAtual());
        f.dataFim = defaultIfBlank(req.getParameter("dataFim"), hojeIso());
        f.criterioData = normalizarCriterio(req.getParameter("criterioData"));
        f.direcao = normalizarEnum(req.getParameter("direcao"), "TODOS");
        f.tipo = defaultIfBlank(req.getParameter("tipo"), "TODOS");
        f.status = normalizarEnum(req.getParameter("status"), "ATIVOS");
        f.busca = Optional.ofNullable(req.getParameter("busca")).orElse("").trim();

        List<Integer> idsPermitidos = new ArrayList<>();
        for (Filial fil : filiaisPermitidas) {
            if (fil.getIdFilial() > 0 && !idsPermitidos.contains(fil.getIdFilial())) {
                idsPermitidos.add(fil.getIdFilial());
            }
        }

        String rawFilial = req.getParameter("idFilial");
        if (rawFilial == null || rawFilial.isBlank() || "ATUAL".equalsIgnoreCase(rawFilial.trim())) {
            Integer ativa = usuario.getUnidadeAtivaId();
            Object sessFilial = session.getAttribute("idFilialAtiva");
            rawFilial = ativa != null ? String.valueOf(ativa)
                    : (sessFilial != null ? String.valueOf(sessFilial)
                    : (!idsPermitidos.isEmpty() ? String.valueOf(idsPermitidos.get(0)) : ""));
        }

        if ("TODAS".equalsIgnoreCase(rawFilial.trim()) && podeConsolidarTodas) {
            f.escopoFilial = "TODAS";
            f.filiaisIds = idsPermitidos;
        } else {
            f.escopoFilial = "SELECIONADA";
            f.filiaisIds = parseIdsFilialPermitidos(rawFilial, idsPermitidos, usuario, session);
        }
        return f;
    }

    private boolean usuarioTemPermissaoRede(Usuario usuario, HttpSession session) {
        String perfil = usuario.getPerfil();
        if (perfil != null && (
                PerfilUsuario.SUPER_ADMINISTRADOR.name().equalsIgnoreCase(perfil) ||
                PerfilUsuario.ADMINISTRADOR.name().equalsIgnoreCase(perfil) ||
                perfil.toLowerCase(Locale.ROOT).contains("super") ||
                perfil.toLowerCase(Locale.ROOT).contains("admin"))) {
            return true;
        }
        return Boolean.TRUE.equals(session.getAttribute("podeVerTodasFiliais"));
    }

    private List<Integer> parseIdsFilialPermitidos(
            String raw,
            List<Integer> idsPermitidos,
            Usuario usuario,
            HttpSession session
    ) {
        Set<Integer> permitidasSet = new LinkedHashSet<>(idsPermitidos);
        List<Integer> resultado = new ArrayList<>();

        for (String parte : raw.split(",")) {
            try {
                int id = Integer.parseInt(parte.trim());
                if (id > 0 && (permitidasSet.isEmpty() || permitidasSet.contains(id))) {
                    resultado.add(id);
                }
            } catch (NumberFormatException ignored) {
            }
        }

        if (resultado.isEmpty()) {
            Integer ativa = usuario.getUnidadeAtivaId();
            Object sessFilial = session.getAttribute("idFilialAtiva");
            if (ativa != null && (permitidasSet.isEmpty() || permitidasSet.contains(ativa))) {
                resultado.add(ativa);
            } else if (sessFilial != null) {
                try {
                    int idSess = Integer.parseInt(String.valueOf(sessFilial).trim());
                    if (permitidasSet.isEmpty() || permitidasSet.contains(idSess)) {
                        resultado.add(idSess);
                    }
                } catch (NumberFormatException ignored) {
                }
            }
            if (resultado.isEmpty() && !idsPermitidos.isEmpty()) {
                resultado.add(idsPermitidos.get(0));
            }
        }
        return resultado;
    }

    private String normalizarCriterio(String v) {
        if (v == null) return "LANCAMENTO";
        return switch (v.trim().toUpperCase(Locale.ROOT)) {
            case "RECEBIDA", "EMISSAO", "LANCAMENTO" -> v.trim().toUpperCase(Locale.ROOT);
            default -> "LANCAMENTO";
        };
    }

    private String normalizarEnum(String v, String padrao) {
        return (v == null || v.isBlank()) ? padrao : v.trim().toUpperCase(Locale.ROOT);
    }

    private String defaultIfBlank(String v, String padrao) {
        return (v == null || v.isBlank()) ? padrao : v.trim();
    }

    private String safeUsername(Usuario u) {
        try { return u.getUsername(); } catch (Exception e) { return "usuario"; }
    }

    private String hojeIso() {
        return LocalDate.now().toString();
    }

    private String primeiroDiaMesAtual() {
        return LocalDate.now().withDayOfMonth(1).toString();
    }

    public static class FiltroRelatorio {
        public String escopoFilial;
        public List<Integer> filiaisIds;
        public String dataInicio;
        public String dataFim;
        public String criterioData;
        public String direcao;
        public String tipo;
        public String status;
        public String busca;
    }
}