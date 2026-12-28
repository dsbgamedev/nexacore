package controller;
 
import java.io.IOException;
import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * Wrapper de compatibilidade para a rota legada {@code /ListarFretesServlet}.
 * Define a {@code acao} padrão como {@code listar} quando omitida e encaminha
 * (forward) a requisição para o {@link FreteServlet} sem duplicar lógica.
 */
@WebServlet("/ListarFretesServlet")
public class ListarFretesServlet extends HttpServlet {
	// Garante acao=listar apenas se ainda não houver definição e delega ao Front Controller
    @Override
    protected void service(HttpServletRequest req, HttpServletResponse resp)
            throws ServletException, IOException {
        if (req.getAttribute("acao") == null && req.getParameter("acao") == null) {
            req.setAttribute("acao", "listar");
        }
        req.getRequestDispatcher("/FreteServlet").forward(req, resp);
    }
}