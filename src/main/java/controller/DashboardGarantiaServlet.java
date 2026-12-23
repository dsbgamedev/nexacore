package controller;

import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import model.Usuario;

import java.io.IOException;

@WebServlet(urlPatterns = {"/DashboardGarantiaServlet"})
public class DashboardGarantiaServlet extends HttpServlet {

    @Override
    protected void doGet(HttpServletRequest req, HttpServletResponse resp) throws ServletException, IOException {
        HttpSession session = req.getSession(false);
        Object usuario = session != null ? session.getAttribute("usuarioLogado") : null;

        if (!(usuario instanceof Usuario)) {
            resp.sendRedirect(req.getContextPath() + "/LoginServlet?message=session_expired");
            return;
        }

        resp.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
        resp.setHeader("Pragma", "no-cache");

        Object filialSessao = session.getAttribute("idFilialAtiva");
        String idFilialParam = req.getParameter("idFilial");
        if (filialSessao == null && idFilialParam != null && idFilialParam.matches("\\d+")) {
            req.setAttribute("idFilialFallback", Integer.parseInt(idFilialParam));
        }

        req.getRequestDispatcher("/WEB-INF/jsp/dashboard-garantias.jsp").forward(req, resp);
    }
}