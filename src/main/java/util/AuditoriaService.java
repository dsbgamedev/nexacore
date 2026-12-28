package util;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.SQLException;

import conexao.Conexao;
import model.Usuario;

public class AuditoriaService {

    public static void registrar(
            Long usuarioId,
            String usuarioNome,
            String modulo,
            String acao,
            String entidade,
            Long registroId,
            String descricao,
            String dadosAnterioresJson,
            String dadosNovosJson,
            String ipOrigem) {
        registrar(
            usuarioId,
            usuarioNome,
            modulo,
            acao,
            entidade,
            registroId,
            descricao,
            dadosAnterioresJson,
            dadosNovosJson,
            ipOrigem,
            true
        );
    }

    public static void registrar(
            Long usuarioId,
            String usuarioNome,
            String modulo,
            String acao,
            String entidade,
            Long registroId,
            String descricao,
            String dadosAnterioresJson,
            String dadosNovosJson,
            String ipOrigem,
            boolean sucesso) {

    	String sql = "INSERT INTO auditoria (" +
                "usuario_id, usuario_nome, modulo, acao, entidade, registro_id, " +
                "descricao, dados_anteriores, dados_novos, ip_origem, sucesso) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?::jsonb, ?::jsonb, ?, ?)";

        Connection conn = null;
        PreparedStatement stmt = null;

        try {
            conn = Conexao.conectar();
            stmt = conn.prepareStatement(sql);

            if (usuarioId != null) {
                stmt.setLong(1, usuarioId);
            } else {
                stmt.setNull(1, java.sql.Types.BIGINT);
            }

            stmt.setString(2, usuarioNome != null ? usuarioNome : "SISTEMA");
            stmt.setString(3, modulo);
            stmt.setString(4, acao);
            stmt.setString(5, entidade);

            if (registroId != null) {
                stmt.setLong(6, registroId);
            } else {
                stmt.setNull(6, java.sql.Types.BIGINT);
            }

            stmt.setString(7, descricao);
            stmt.setString(8, normalizarJsonb(dadosAnterioresJson));
            stmt.setString(9, normalizarJsonb(dadosNovosJson));
            stmt.setString(10, ipOrigem);
            stmt.setBoolean(11, sucesso);

            stmt.executeUpdate();
        } catch (SQLException e) {
            System.err.println("Erro ao registrar auditoria: " + e.getMessage());
            e.printStackTrace();
        } finally {
            Conexao.fechar(null, stmt, conn);
        }
    }

    public static void registrarAcessoNegado(Usuario usuario, String modulo, String rota,
                                              String motivo, String ipOrigem) {
        Long id = (usuario != null) ? Long.valueOf(usuario.getId()) : null;
        String nome = (usuario != null) ? usuario.getUsername() : "ANONIMO";
        registrar(
            id,
            nome,
            modulo,
            "ACESSO_NEGADO",
            "rota",
            id,
            "Bloqueio em " + rota + ": " + motivo,
            null,
            null,
            ipOrigem,
            false
        );
    }

    private static String normalizarJsonb(String valor) {
        if (valor == null || valor.isBlank()) {
            return "{}";
        }
        String trimmed = valor.trim();
        if ((trimmed.startsWith("{") && trimmed.endsWith("}")) ||
            (trimmed.startsWith("[") && trimmed.endsWith("]"))) {
            return trimmed;
        }
        String escapado = trimmed.replace("\\", "\\\\").replace("\"", "\\\"");
        return "{\"texto\":\"" + escapado + "\"}";
    }
}