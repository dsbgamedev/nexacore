package dao;

import conexao.Conexao;
import dto.OpcaoRecebimentoDTO;
import model.RecebimentoMovimentacao;
import util.RecebimentoUtil;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Types;
import java.util.ArrayList;
import java.util.List;

public class ControleRecebimentoDAO {

    public ControleRecebimentoDAO() {
    }

    public List<OpcaoRecebimentoDTO> listarTiposAtivos() throws SQLException {
        String sql = "SELECT id, codigo, descricao, direcao_padrao " +
                     "FROM tipo_movimentacao_recebimento " +
                     "WHERE ativo = TRUE " +
                     "ORDER BY id ASC";
        List<OpcaoRecebimentoDTO> lista = new ArrayList<>();
        try (Connection conn = Conexao.conectar();
             PreparedStatement ps = conn.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                lista.add(new OpcaoRecebimentoDTO(
                        rs.getInt("id"),
                        rs.getString("codigo"),
                        rs.getString("descricao"),
                        rs.getString("direcao_padrao")
                ));
            }
        }
        return lista;
    }

    public List<OpcaoRecebimentoDTO> listarStatusAtivos() throws SQLException {
        String sql = "SELECT id, codigo, descricao " +
                     "FROM status_recebimento " +
                     "WHERE ativo = TRUE " +
                     "ORDER BY ordem ASC, id ASC";
        List<OpcaoRecebimentoDTO> lista = new ArrayList<>();
        try (Connection conn = Conexao.conectar();
             PreparedStatement ps = conn.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                lista.add(new OpcaoRecebimentoDTO(
                        rs.getInt("id"),
                        rs.getString("codigo"),
                        rs.getString("descricao"),
                        null
                ));
            }
        }
        return lista;
    }

    public List<RecebimentoMovimentacao> listar(int idFilial, String tipo, String status, String busca) throws SQLException {
        StringBuilder sql = new StringBuilder(
                "SELECT n.id, n.id_filial, f.origem_codigo, f.sufixo, n.id_fornecedor, n.parceiro_nome, " +
                "       n.id_tipo_movimentacao, t.codigo AS tipo_codigo, t.descricao AS tipo_descricao, " +
                "       n.direcao, n.numero_nota, n.pedido_cross, n.data_emissao, " +
                "       n.data_recebida, n.data_lancamento, n.qtd_itens, n.valor_total, n.responsavel, " +
                "       n.usuario_operacao, n.finalizado_em, " +
                "       n.id_status_recebimento, s.codigo AS status_codigo, s.descricao AS status_descricao, " +
                "       n.motivo_pendencia, n.observacao, " +
                "       (SELECT COUNT(*) FROM controle_recebimento_anexo a WHERE a.id_nota = n.id) AS qtd_anexos " +
                "FROM controle_recebimento_nota n " +
                "JOIN filiais f ON f.id_filial = n.id_filial " +
                "LEFT JOIN tipo_movimentacao_recebimento t ON t.id = n.id_tipo_movimentacao " +
                "LEFT JOIN status_recebimento s ON s.id = n.id_status_recebimento " +
                "WHERE n.id_filial = ? "
        );

        List<Object> params = new ArrayList<>();
        params.add(idFilial);

        String tipoLimpo = RecebimentoUtil.trimToNull(tipo);
        if (tipoLimpo != null && !"TODOS".equalsIgnoreCase(tipoLimpo)) {
            sql.append("AND t.codigo = ? ");
            params.add(tipoLimpo);
        }

        String statusLimpo = RecebimentoUtil.trimToNull(status);
        if (statusLimpo != null && !"TODOS".equalsIgnoreCase(statusLimpo)) {
            if ("ATIVOS".equalsIgnoreCase(statusLimpo)) {
                sql.append("AND COALESCE(UPPER(TRIM(s.codigo)), '') <> 'CANCELADO' ");
            } else {
                sql.append("AND UPPER(TRIM(s.codigo)) = UPPER(TRIM(?)) ");
                params.add(statusLimpo);
            }
        }

        String buscaLimpa = RecebimentoUtil.trimToNull(busca);
        if (buscaLimpa != null) {
            sql.append("AND (LOWER(COALESCE(n.numero_nota, '')) LIKE ? " +
                       " OR LOWER(COALESCE(n.pedido_cross, '')) LIKE ? " +
                       " OR LOWER(COALESCE(n.parceiro_nome, '')) LIKE ? " +
                       " OR CAST(n.id AS TEXT) LIKE ?) ");
            String like = "%" + buscaLimpa.toLowerCase() + "%";
            params.add(like);
            params.add(like);
            params.add(like);
            params.add(like);
        }

        sql.append("ORDER BY n.id DESC LIMIT 200");

        List<RecebimentoMovimentacao> lista = new ArrayList<>();
        try (Connection conn = Conexao.conectar();
             PreparedStatement ps = conn.prepareStatement(sql.toString())) {

            for (int i = 0; i < params.size(); i++) {
                ps.setObject(i + 1, params.get(i));
            }

            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    RecebimentoMovimentacao item = new RecebimentoMovimentacao();
                    item.setId(rs.getLong("id"));
                    item.setIdFilial(rs.getInt("id_filial"));
                    item.setOrigemCodigo((Integer) rs.getObject("origem_codigo"));
                    item.setSufixo(rs.getString("sufixo"));
                    item.setIdFornecedor((Long) rs.getObject("id_fornecedor"));
                    item.setParceiroNome(rs.getString("parceiro_nome"));
                    item.setIdTipoMovimentacao(rs.getInt("id_tipo_movimentacao"));
                    item.setTipoCodigo(rs.getString("tipo_codigo"));
                    item.setTipoDescricao(rs.getString("tipo_descricao"));
                    item.setTipoMovimentacao(rs.getString("tipo_codigo"));
                    item.setDirecao(rs.getString("direcao"));
                    item.setNumeroNota(rs.getString("numero_nota"));
                    item.setPedidoCross(rs.getString("pedido_cross"));
                    item.setDataEmissao(RecebimentoUtil.toLocalDate(rs.getDate("data_emissao")));
                    item.setDataRecebida(RecebimentoUtil.toLocalDate(rs.getDate("data_recebida")));
                    item.setDataLancamento(RecebimentoUtil.toLocalDate(rs.getDate("data_lancamento")));
                    item.setQtdItens(rs.getBigDecimal("qtd_itens"));
                    item.setValorTotal(rs.getBigDecimal("valor_total"));
                    item.setResponsavel(rs.getString("responsavel"));
                    item.setUsuarioOperacao(rs.getString("usuario_operacao"));
                    item.setFinalizadoEm(rs.getTimestamp("finalizado_em") != null ? rs.getTimestamp("finalizado_em").toString() : null);
                    item.setIdStatusRecebimento(rs.getInt("id_status_recebimento"));
                    item.setStatusCodigo(rs.getString("status_codigo"));
                    item.setStatusDescricao(rs.getString("status_descricao"));
                    item.setStatusEntrada(rs.getString("status_codigo"));
                    item.setMotivoPendencia(rs.getString("motivo_pendencia"));
                    item.setObservacao(rs.getString("observacao"));
                    item.setQtdAnexos(rs.getInt("qtd_anexos"));
                    lista.add(item);
                }
            }
        }
        return lista;
    }
    
    public List<java.util.Map<String, Object>> listarAnexosPorNota(long idNota) throws SQLException {
        String sql = "SELECT id, id_nota, categoria, nome_arquivo, mime_type, tamanho_bytes, enviado_por, criado_em " +
                     "FROM controle_recebimento_anexo " +
                     "WHERE id_nota = ? " +
                     "ORDER BY id DESC";

        List<java.util.Map<String, Object>> lista = new ArrayList<>();
        try (Connection conn = Conexao.conectar();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, idNota);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    java.util.Map<String, Object> m = new java.util.HashMap<>();
                    m.put("id", rs.getLong("id"));
                    m.put("idNota", rs.getLong("id_nota"));
                    m.put("categoria", rs.getString("categoria"));
                    m.put("nomeArquivo", rs.getString("nome_arquivo"));
                    m.put("mimeType", rs.getString("mime_type"));
                    m.put("tamanhoBytes", rs.getLong("tamanho_bytes"));
                    m.put("enviadoPor", rs.getString("enviado_por"));
                    m.put("criadoEm", rs.getTimestamp("criado_em") != null ? rs.getTimestamp("criado_em").toString() : null);
                    lista.add(m);
                }
            }
        }
        return lista;
    }

    public java.util.Map<String, Object> buscarAnexoPorId(long idAnexo) throws SQLException {
        String sql = "SELECT id, id_nota, categoria, nome_arquivo, caminho_arquivo, mime_type " +
                     "FROM controle_recebimento_anexo WHERE id = ?";

        try (Connection conn = Conexao.conectar();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, idAnexo);
            try (ResultSet rs = ps.executeQuery()) {
                if (!rs.next()) return null;
                java.util.Map<String, Object> m = new java.util.HashMap<>();
                m.put("id", rs.getLong("id"));
                m.put("idNota", rs.getLong("id_nota"));
                m.put("categoria", rs.getString("categoria"));
                m.put("nomeArquivo", rs.getString("nome_arquivo"));
                m.put("caminhoArquivo", rs.getString("caminho_arquivo"));
                m.put("mimeType", rs.getString("mime_type"));
                return m;
            }
        }
    }
    
    public RecebimentoMovimentacao buscarPorId(long idNota) throws SQLException {
        String sql =
                "SELECT n.id, n.id_filial, f.origem_codigo, f.sufixo, n.id_fornecedor, n.parceiro_nome, " +
                "       n.id_tipo_movimentacao, t.codigo AS tipo_codigo, t.descricao AS tipo_descricao, " +
                "       n.direcao, n.numero_nota, n.pedido_cross, n.data_emissao, " +
                "       n.data_recebida, n.data_lancamento, n.qtd_itens, n.valor_total, n.responsavel, " +
                "       n.usuario_operacao, n.finalizado_em, " +
                "       n.id_status_recebimento, s.codigo AS status_codigo, s.descricao AS status_descricao, " +
                "       n.motivo_pendencia, n.observacao, " +
                "       (SELECT COUNT(*) FROM controle_recebimento_anexo a WHERE a.id_nota = n.id) AS qtd_anexos " +
                "FROM controle_recebimento_nota n " +
                "JOIN filiais f ON f.id_filial = n.id_filial " +
                "LEFT JOIN tipo_movimentacao_recebimento t ON t.id = n.id_tipo_movimentacao " +
                "LEFT JOIN status_recebimento s ON s.id = n.id_status_recebimento " +
                "WHERE n.id = ?";

        try (Connection conn = Conexao.conectar();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, idNota);
            try (ResultSet rs = ps.executeQuery()) {
                if (!rs.next()) {
                    return null;
                }
                RecebimentoMovimentacao item = new RecebimentoMovimentacao();
                item.setId(rs.getLong("id"));
                item.setIdFilial(rs.getInt("id_filial"));
                item.setOrigemCodigo((Integer) rs.getObject("origem_codigo"));
                item.setSufixo(rs.getString("sufixo"));
                item.setIdFornecedor((Long) rs.getObject("id_fornecedor"));
                item.setParceiroNome(rs.getString("parceiro_nome"));
                item.setIdTipoMovimentacao(rs.getInt("id_tipo_movimentacao"));
                item.setTipoCodigo(rs.getString("tipo_codigo"));
                item.setTipoDescricao(rs.getString("tipo_descricao"));
                item.setTipoMovimentacao(rs.getString("tipo_codigo"));
                item.setDirecao(rs.getString("direcao"));
                item.setNumeroNota(rs.getString("numero_nota"));
                item.setPedidoCross(rs.getString("pedido_cross"));
                item.setDataEmissao(RecebimentoUtil.toLocalDate(rs.getDate("data_emissao")));
                item.setDataRecebida(RecebimentoUtil.toLocalDate(rs.getDate("data_recebida")));
                item.setDataLancamento(RecebimentoUtil.toLocalDate(rs.getDate("data_lancamento")));
                item.setQtdItens(rs.getBigDecimal("qtd_itens"));
                item.setValorTotal(rs.getBigDecimal("valor_total"));
                item.setResponsavel(rs.getString("responsavel"));
                item.setUsuarioOperacao(rs.getString("usuario_operacao"));
                item.setFinalizadoEm(rs.getTimestamp("finalizado_em") != null ? rs.getTimestamp("finalizado_em").toString() : null);
                item.setIdStatusRecebimento(rs.getInt("id_status_recebimento"));
                item.setStatusCodigo(rs.getString("status_codigo"));
                item.setStatusDescricao(rs.getString("status_descricao"));
                item.setStatusEntrada(rs.getString("status_codigo"));
                item.setMotivoPendencia(rs.getString("motivo_pendencia"));
                item.setObservacao(rs.getString("observacao"));
                item.setQtdAnexos(rs.getInt("qtd_anexos"));
                return item;
            }
        }
    }

    public boolean existeNumeracaoDuplicada(int idFilial, String numeroNota, String pedidoCross, long ignorarId) throws SQLException {
        String notaLimpa = RecebimentoUtil.trimToNull(numeroNota);
        String pedidoLimpo = RecebimentoUtil.trimToNull(pedidoCross);
        if (notaLimpa == null && pedidoLimpo == null) {
            return false;
        }

        StringBuilder sql = new StringBuilder(
                "SELECT 1 FROM controle_recebimento_nota WHERE id_filial = ? AND ("
        );
        boolean adicionou = false;
        if (notaLimpa != null) {
            sql.append("LOWER(TRIM(numero_nota)) = LOWER(TRIM(?))");
            adicionou = true;
        }
        if (pedidoLimpo != null) {
            if (adicionou) {
                sql.append(" OR ");
            }
            sql.append("LOWER(TRIM(pedido_cross)) = LOWER(TRIM(?))");
        }
        sql.append(")");
        if (ignorarId > 0) {
            sql.append(" AND id <> ?");
        }
        sql.append(" LIMIT 1");

        try (Connection conn = Conexao.conectar();
             PreparedStatement ps = conn.prepareStatement(sql.toString())) {
            int idx = 1;
            ps.setInt(idx++, idFilial);
            if (notaLimpa != null) {
                ps.setString(idx++, notaLimpa);
            }
            if (pedidoLimpo != null) {
                ps.setString(idx++, pedidoLimpo);
            }
            if (ignorarId > 0) {
                ps.setLong(idx++, ignorarId);
            }
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next();
            }
        }
    }

    public long inserir(RecebimentoMovimentacao item) throws SQLException {
        String sql =
                "INSERT INTO controle_recebimento_nota " +
                "(id_filial, id_fornecedor, parceiro_nome, id_tipo_movimentacao, direcao, numero_nota, " +
                " pedido_cross, data_emissao, data_recebida, data_lancamento, qtd_itens, valor_total, " +
                " origem_codigo, responsavel, usuario_operacao, id_status_recebimento, motivo_pendencia, observacao, " +
                " finalizado_em) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, " +
                "        CASE WHEN ? = 'FINALIZADO' THEN NOW() ELSE NULL END) RETURNING id";

        try (Connection conn = Conexao.conectar();
             PreparedStatement ps = conn.prepareStatement(sql)) {

            String codigoStatus = item.getStatusCodigo() != null ? item.getStatusCodigo() : "PENDENTE";

            ps.setInt(1, item.getIdFilial());
            ps.setObject(2, item.getIdFornecedor(), Types.BIGINT);
            ps.setObject(3, item.getParceiroNome(), Types.VARCHAR);
            ps.setInt(4, item.getIdTipoMovimentacao());
            ps.setString(5, item.getDirecao());
            ps.setObject(6, item.getNumeroNota(), Types.VARCHAR);
            ps.setObject(7, item.getPedidoCross(), Types.VARCHAR);
            ps.setObject(8, RecebimentoUtil.toSqlDate(item.getDataEmissao()), Types.DATE);
            ps.setObject(9, RecebimentoUtil.toSqlDate(item.getDataRecebida()), Types.DATE);
            ps.setObject(10, RecebimentoUtil.toSqlDate(item.getDataLancamento()), Types.DATE);
            ps.setBigDecimal(11, item.getQtdItens());
            ps.setBigDecimal(12, item.getValorTotal());
            ps.setObject(13, item.getOrigemCodigo(), Types.INTEGER);
            ps.setObject(14, RecebimentoUtil.trimToNull(item.getResponsavel()), Types.VARCHAR);
            ps.setObject(15, RecebimentoUtil.trimToNull(item.getUsuarioOperacao()), Types.VARCHAR);
            ps.setInt(16, item.getIdStatusRecebimento());
            ps.setObject(17, RecebimentoUtil.trimToNull(item.getMotivoPendencia()), Types.VARCHAR);
            ps.setObject(18, RecebimentoUtil.trimToNull(item.getObservacao()), Types.VARCHAR);
            ps.setString(19, codigoStatus);

            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? rs.getLong(1) : 0L;
            }
        }
    }

    public boolean atualizar(RecebimentoMovimentacao item) throws SQLException {
        String sql =
                "UPDATE controle_recebimento_nota " +
                "SET id_fornecedor = ?, parceiro_nome = ?, id_tipo_movimentacao = ?, direcao = ?, " +
                "    numero_nota = ?, pedido_cross = ?, data_emissao = ?, data_recebida = ?, " +
                "    data_lancamento = ?, qtd_itens = ?, valor_total = ?, responsavel = ?, " +
                "    usuario_operacao = ?, id_status_recebimento = ?, motivo_pendencia = ?, " +
                "    observacao = ?, atualizado_em = NOW(), " +
                "    finalizado_em = CASE " +
                "        WHEN ? = 'FINALIZADO' AND finalizado_em IS NULL THEN NOW() " +
                "        WHEN ? <> 'FINALIZADO' THEN NULL " +
                "        ELSE finalizado_em " +
                "    END " +
                "WHERE id = ? AND id_filial = ?";

        String codigoStatus = item.getStatusCodigo() != null ? item.getStatusCodigo() : "PENDENTE";

        try (Connection conn = Conexao.conectar();
             PreparedStatement ps = conn.prepareStatement(sql)) {

            ps.setObject(1, item.getIdFornecedor(), Types.BIGINT);
            ps.setObject(2, item.getParceiroNome(), Types.VARCHAR);
            ps.setInt(3, item.getIdTipoMovimentacao());
            ps.setString(4, item.getDirecao());
            ps.setObject(5, item.getNumeroNota(), Types.VARCHAR);
            ps.setObject(6, item.getPedidoCross(), Types.VARCHAR);
            ps.setObject(7, RecebimentoUtil.toSqlDate(item.getDataEmissao()), Types.DATE);
            ps.setObject(8, RecebimentoUtil.toSqlDate(item.getDataRecebida()), Types.DATE);
            ps.setObject(9, RecebimentoUtil.toSqlDate(item.getDataLancamento()), Types.DATE);
            ps.setBigDecimal(10, item.getQtdItens());
            ps.setBigDecimal(11, item.getValorTotal());
            ps.setObject(12, RecebimentoUtil.trimToNull(item.getResponsavel()), Types.VARCHAR);
            ps.setObject(13, RecebimentoUtil.trimToNull(item.getUsuarioOperacao()), Types.VARCHAR);
            ps.setInt(14, item.getIdStatusRecebimento());
            ps.setObject(15, RecebimentoUtil.trimToNull(item.getMotivoPendencia()), Types.VARCHAR);
            ps.setObject(16, RecebimentoUtil.trimToNull(item.getObservacao()), Types.VARCHAR);
            ps.setString(17, codigoStatus);
            ps.setString(18, codigoStatus);
            ps.setLong(19, item.getId());
            ps.setInt(20, item.getIdFilial());

            return ps.executeUpdate() > 0;
        }
    }

    public boolean finalizar(long idNota, String usuarioOperacao, String observacaoExtra) throws SQLException {
        String sql =
                "UPDATE controle_recebimento_nota " +
                "SET id_status_recebimento = (SELECT id FROM status_recebimento WHERE codigo = 'FINALIZADO' LIMIT 1), " +
                "    motivo_pendencia = NULL, " +
                "    usuario_operacao = COALESCE(?, usuario_operacao), " +
                "    finalizado_em = NOW(), " +
                "    atualizado_em = NOW(), " +
                "    observacao = CASE " +
                "        WHEN ? IS NULL OR ? = '' THEN observacao " +
                "        WHEN observacao IS NULL OR observacao = '' THEN ? " +
                "        ELSE observacao || ' | ' || ? " +
                "    END " +
                "WHERE id = ?";

        String obs = RecebimentoUtil.trimToNull(observacaoExtra);
        String login = RecebimentoUtil.trimToNull(usuarioOperacao);

        try (Connection conn = Conexao.conectar();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setObject(1, login, Types.VARCHAR);
            ps.setObject(2, obs, Types.VARCHAR);
            ps.setObject(3, obs, Types.VARCHAR);
            ps.setObject(4, obs, Types.VARCHAR);
            ps.setObject(5, obs, Types.VARCHAR);
            ps.setLong(6, idNota);
            return ps.executeUpdate() > 0;
        }
    }

    public boolean excluir(long idNota) throws SQLException {
        String sql =
                "UPDATE controle_recebimento_nota " +
                "SET id_status_recebimento = (SELECT id FROM status_recebimento WHERE codigo = 'CANCELADO' LIMIT 1), " +
                "    atualizado_em = NOW(), " +
                "    observacao = CASE " +
                "        WHEN observacao IS NULL OR observacao = '' THEN 'Cancelado no sistema' " +
                "        ELSE observacao || ' | Cancelado no sistema' " +
                "    END " +
                "WHERE id = ?";

        try (Connection conn = Conexao.conectar();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, idNota);
            return ps.executeUpdate() > 0;
        }
    }

    public void registrarAnexo(long idNota, String categoria, String nomeOriginal,
                               String caminhoArquivo, String mimeType, long tamanhoBytes,
                               String enviadoPor) throws SQLException {
        String sql =
                "INSERT INTO controle_recebimento_anexo " +
                "(id_nota, categoria, nome_arquivo, caminho_arquivo, mime_type, tamanho_bytes, enviado_por) " +
                "VALUES (?, ?, ?, ?, ?, ?, ?)";

        try (Connection conn = Conexao.conectar();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, idNota);
            ps.setString(2, categoria);
            ps.setString(3, nomeOriginal);
            ps.setString(4, caminhoArquivo);
            ps.setObject(5, mimeType, Types.VARCHAR);
            ps.setLong(6, tamanhoBytes);
            ps.setObject(7, RecebimentoUtil.trimToNull(enviadoPor), Types.VARCHAR);
            ps.executeUpdate();
        }
    }
}