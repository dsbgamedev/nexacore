package controller;

import java.io.IOException;
import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * Wrapper de compatibilidade para as rotas legadas {@code /LancarFreteServlet}
 * e {@code /ListarTransportadorasServlet}. Traduz a URL/método antigo para a
 * {@code acao} correspondente e encaminha (forward) para o {@link FreteServlet}.
 */
@WebServlet({"/LancarFreteServlet", "/ListarTransportadorasServlet"})
public class LancarFreteServlet extends HttpServlet {
	// Intercepta chamadas antigas e define a ação antes de delegar ao Front Controller
    @Override
    protected void service(HttpServletRequest req, HttpServletResponse resp)
            throws ServletException, IOException {
    	// Rota antiga de autocomplete/listagem de transportadoras
        if ("/ListarTransportadorasServlet".equals(req.getServletPath())) {
            req.setAttribute("acao", "autocomplete");
        } else if ("GET".equalsIgnoreCase(req.getMethod())
                && req.getAttribute("acao") == null
                && req.getParameter("acao") == null) {
        	// GET legado em /LancarFreteServlet abre a tela de lançamento (sem sobrescrever ação explícita)
            req.setAttribute("acao", "lancamento");
        }
       
        // Encaminha mantendo método HTTP, parâmetros e corpo originais
        req.getRequestDispatcher("/FreteServlet").forward(req, resp);
    }
}