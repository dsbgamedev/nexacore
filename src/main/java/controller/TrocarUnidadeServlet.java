package controller;

import com.google.gson.Gson;
import dao.RelatorioRecebimentoDAO;
import dto.UnidadeDTO;
import jakarta.servlet.ServletException;
import jakarta.servlet.annotation.WebServlet;
import jakarta.servlet.http.HttpServlet;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import model.Filial;
import model.Usuario;

import java.io.IOException;
import java.io.PrintWriter;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@WebServlet(name = "TrocarUnidadeServlet", urlPatterns = {"/TrocarUnidadeServlet"})
public class TrocarUnidadeServlet extends HttpServlet {

    private final Gson gson = new Gson();
    private final RelatorioRecebimentoDAO relatorioDAO = new RelatorioRecebimentoDAO();

    @Override
    protected void doPost(HttpServletRequest request, HttpServletResponse response) throws ServletException, IOException {
        response.setContentType("application/json");
        response.setCharacterEncoding("UTF-8");
        PrintWriter out = response.getWriter();
        Map<String, Object> respMap = new LinkedHashMap<>();

        try {
            String unidadeIdStr = request.getParameter("id");
            if (unidadeIdStr == null || unidadeIdStr.trim().isEmpty()) {
                response.setStatus(HttpServletResponse.SC_BAD_REQUEST);
                respMap.put("sucesso", false);
                respMap.put("erro", "ID da unidade não fornecido.");
                out.write(gson.toJson(respMap));
                return;
            }

            final int unidadeId;
            try {
                unidadeId = Integer.parseInt(unidadeIdStr.trim());
            } catch (NumberFormatException e) {
                response.setStatus(HttpServletResponse.SC_BAD_REQUEST);
                respMap.put("sucesso", false);
                respMap.put("erro", "ID da unidade inválido.");
                out.write(gson.toJson(respMap));
                return;
            }

            HttpSession session = request.getSession(false);
            Usuario usuario = (session != null) ? (Usuario) session.getAttribute("usuarioLogado") : null;

            if (usuario == null) {
                response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                respMap.put("sucesso", false);
                respMap.put("erro", "Sessão expirada.");
                out.write(gson.toJson(respMap));
                return;
            }

            boolean isAdmin = usuario.getPerfil() != null && (
                "SUPER_ADMINISTRADOR".equalsIgnoreCase(usuario.getPerfil()) ||
                "ADMINISTRADOR".equalsIgnoreCase(usuario.getPerfil())
            );

            String nomeUnidadeEncontrada = null;
            boolean autorizado = isAdmin;

            // 1. Verifica na lista em memória
            if (usuario.getUnidadesPermitidasObjetos() != null) {
                for (UnidadeDTO u : usuario.getUnidadesPermitidasObjetos()) {
                    if (u.getId() == unidadeId) {
                        autorizado = true;
                        nomeUnidadeEncontrada = u.getNome();
                        break;
                    }
                }
            }

            // 2. Revalida no banco (usuario_unidades) para refletir alterações recentes
            if (!autorizado || nomeUnidadeEncontrada == null) {
                try {
                    List<Filial> permitidasBanco = relatorioDAO.listarFiliaisPermitidasUsuario(usuario.getId());
                    for (Filial f : permitidasBanco) {
                        if (f.getIdFilial() == unidadeId) {
                            autorizado = true;
                            nomeUnidadeEncontrada = f.getOrigemCodigo() + " - " + f.getSufixo();
                            break;
                        }
                    }
                } catch (Exception ignored) {
                    // Mantém resultado da checagem em memória se o banco falhar
                }
            }

            if (!autorizado) {
                response.setStatus(HttpServletResponse.SC_FORBIDDEN);
                respMap.put("sucesso", false);
                respMap.put("erro", "Você não tem permissão para acessar esta unidade.");
                out.write(gson.toJson(respMap));
                return;
            }

            usuario.setUnidadeAtivaId(unidadeId);
            if (nomeUnidadeEncontrada != null) {
                usuario.setUnidadeAtivaNome(nomeUnidadeEncontrada);
            }

            session.setAttribute("usuarioLogado", usuario);
            session.setAttribute("idFilialAtiva", unidadeId);

            response.setStatus(HttpServletResponse.SC_OK);
            respMap.put("sucesso", true);
            respMap.put("idFilialAtiva", unidadeId);
            out.write(gson.toJson(respMap));

        } catch (Exception e) {
            e.printStackTrace();
            response.setStatus(HttpServletResponse.SC_INTERNAL_SERVER_ERROR);
            respMap.put("sucesso", false);
            respMap.put("erro", "Erro técnico ao trocar unidade: " + e.getMessage());
            out.write(gson.toJson(respMap));
        }
    }
}