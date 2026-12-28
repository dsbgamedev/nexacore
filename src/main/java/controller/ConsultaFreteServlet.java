package controller;

import java.io.IOException;
import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * Wrapper de compatibilidade para a rota legada {@code /ConsultaFreteServlet}.
 * Intercepta GET/POST antigos, define a {@code acao} padrão quando omitida e
 * encaminha (forward) tudo para o {@link FreteServlet} sem duplicar lógica.
 */
@WebServlet("/ConsultaFreteServlet")
public class ConsultaFreteServlet extends HttpServlet {
	
	// Sobrescreve service para capturar GET e POST antes do despacho padrão do HttpServlet
    @Override
    protected void service(HttpServletRequest req, HttpServletResponse resp)
            throws ServletException, IOException {
    	// Só preenche "acao" se ninguém já tiver definido via atributo ou parâmetro da URL/form
        if (req.getAttribute("acao") == null && req.getParameter("acao") == null) {
        	// GET legado abre a tela de consulta no FreteServlet
            if ("GET".equalsIgnoreCase(req.getMethod())) {
                req.setAttribute("acao", "consulta");
            } else if ("POST".equalsIgnoreCase(req.getMethod()) && req.getParameter("exportType") == null) {
            	// POST legado sem exportType vira consulta JSON; se tiver exportType, o FreteServlet detecta exportação
                req.setAttribute("acao", "consultar");
            }
        }
       // Encaminha mantendo método HTTP, parâmetros e corpo da requisição originais
        req.getRequestDispatcher("/FreteServlet").forward(req, resp);
    }
}