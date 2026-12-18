package controller;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonPrimitive;
import com.google.gson.JsonSerializer;
import dao.ResumoRecebimentoDAO;
import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import dto.ResumoRecebimentoDTO;
import util.RecebimentoUtil;

import java.io.IOException;
import java.time.LocalDate;
import java.util.Map;

@WebServlet(urlPatterns = {"/ResumoRecebimentoServlet", "/api/resumo-recebimento"})
public class ResumoRecebimentoServlet extends HttpServlet {

    private ResumoRecebimentoDAO dao;
    private final Gson gson = new GsonBuilder()
            .registerTypeAdapter(LocalDate.class, (JsonSerializer<LocalDate>) (src, typeOfSrc, context) ->
                    src == null ? null : new JsonPrimitive(src.toString()))
            .create();

    @Override
    public void init() throws ServletException {
        this.dao = new ResumoRecebimentoDAO();
    }

    @Override
    protected void doGet(HttpServletRequest req, HttpServletResponse resp) throws ServletException, IOException {
        boolean isApi = req.getRequestURI().contains("/api/")
                || "1".equals(req.getParameter("json"))
                || "XMLHttpRequest".equals(req.getHeader("X-Requested-With"));

        if (!isApi) {
            req.getRequestDispatcher("/WEB-INF/jsp/resumo-recebimento.jsp").forward(req, resp);
            return;
        }

        resp.setContentType("application/json; charset=UTF-8");

        Integer idFilialSessao = null;
        try {
            Object attr = req.getSession().getAttribute("idFilialAtiva");
            if (attr != null) {
                idFilialSessao = Integer.parseInt(String.valueOf(attr));
            }
        } catch (Exception ignored) {
        }

        int padraoFilial = (idFilialSessao != null) ? idFilialSessao : 6;
        int idFilial = RecebimentoUtil.parseIntOrDefault(req.getParameter("idFilial"), padraoFilial);
        req.getSession().setAttribute("idFilialAtiva", idFilial);

        String tipo = req.getParameter("tipo");
        String status = req.getParameter("status");
        String busca = req.getParameter("busca");
        String direcao = req.getParameter("direcao");
        LocalDate dataFiltro = RecebimentoUtil.parseLocalDateOrNull(req.getParameter("data"));
        LocalDate dataInicio = RecebimentoUtil.parseLocalDateOrNull(req.getParameter("dataInicio"));
        LocalDate dataFim = RecebimentoUtil.parseLocalDateOrNull(req.getParameter("dataFim"));

        if (dataInicio != null && dataFim != null && dataInicio.isAfter(dataFim)) {
            LocalDate tmp = dataInicio;
            dataInicio = dataFim;
            dataFim = tmp;
        }

        try {
            ResumoRecebimentoDTO dados = dao.buscarResumo(
                    idFilial, tipo, status, busca, direcao, dataFiltro, dataInicio, dataFim
            );
            resp.getWriter().write(gson.toJson(dados));
        } catch (Exception e) {
            resp.setStatus(HttpServletResponse.SC_INTERNAL_SERVER_ERROR);
            resp.getWriter().write(gson.toJson(Map.of("erro", e.getMessage())));
        }
    }
}