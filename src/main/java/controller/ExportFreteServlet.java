package controller;

import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;

/**
 * Wrapper de compatibilidade para a rota legada {@code /ExportFreteServlet}.
 * Força a ação {@code exportar} e encaminha (forward) a requisição para o
 * {@link FreteServlet}, mantendo parâmetros, método HTTP e corpo originais.
 */
@WebServlet("/ExportFreteServlet")
public class ExportFreteServlet extends HttpServlet {
	
	// Intercepta GET/POST antigos de exportação e delega ao Front Controller
    @Override
    protected void service(HttpServletRequest req, HttpServletResponse resp)
            throws ServletException, IOException {
        req.setAttribute("acao", "exportar");
        req.getRequestDispatcher("/FreteServlet").forward(req, resp);
    }
}