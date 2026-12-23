package dao;

import conexao.Conexao;
import model.GarantiaEtapa;
import model.GarantiaHistorico;
import model.GarantiaProcesso;
import model.Planejamento;

import java.sql.Connection;
import java.sql.Date;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.Types;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class GarantiaDAO {

    private static final String EXPRESSAO_SLA_CALCULADO = """
            CASE
                WHEN UPPER(COALESCE(e.codigo, '')) = 'CONCLUIDO'
                     OR UPPER(COALESCE(g.etapa_atual, '')) = 'CONCLUÍDO' THEN 'CONCLUIDO'
                WHEN UPPER(COALESCE(e.codigo, '')) = 'RECUSADO'
                     OR UPPER(COALESCE(g.situacao_registro, '')) = 'CANCELADO' THEN 'RECUSADO'
                WHEN s.codigo IS NOT NULL THEN s.codigo
                WHEN g.ultima_atualizacao IS NULL THEN 'SEM_DATA'
                WHEN (CURRENT_DATE - g.ultima_atualizacao) >= 15 THEN 'URGENTE_15'
                ELSE 'NO_PRAZO'
            END
            """;

    private static final String SQL_BASE_SELECT = """
            SELECT
                g.id,
                g.id_filial,
                g.numero_ref,
                g.id_planejamento,
                p.sigla AS plan_sigla,
                p.descricao AS plan_descricao,
                g.id_etapa,
                e.codigo AS etapa_codigo,
                e.descricao AS etapa_descricao,
                e.ordem AS etapa_ordem,
                e.finalizadora AS etapa_finalizadora,
                g.id_sla,
                s.codigo AS sla_codigo,
                s.descricao AS sla_descricao,
                s.cor_hex AS sla_cor_hex,
                s.badge_class AS sla_badge_class,
                g.fornecedor,
                g.cliente,
                g.nf_ticket,
                g.etapa_atual,
                g.status_atual,
                g.proxima_acao,
                g.responsavel,
                g.data_entrega,
                g.ultima_atualizacao,
                g.tipo_encerramento,
                g.situacao_registro,
                g.observacao_fixa,
                CASE
                    WHEN g.ultima_atualizacao IS NULL THEN NULL
                    ELSE (CURRENT_DATE - g.ultima_atualizacao)
                END AS dias_sem_atualizacao,
                (%s) AS sla_status
            FROM garantia_processo g
            LEFT JOIN planejamento p ON p.id = g.id_planejamento
            LEFT JOIN garantia_etapa e ON e.id = g.id_etapa
            LEFT JOIN garantia_sla s ON s.id = g.id_sla
            """.formatted(EXPRESSAO_SLA_CALCULADO);

    public List<GarantiaProcesso> listar(int idFilial, Integer idEtapa, String slaFiltro, String busca) throws Exception {
        StringBuilder sql = new StringBuilder(SQL_BASE_SELECT);
        sql.append(" WHERE g.id_filial = ? ");

        List<Object> params = new ArrayList<>();
        params.add(idFilial);

        if (idEtapa != null && idEtapa > 0) {
            sql.append(" AND g.id_etapa = ? ");
            params.add(idEtapa);
        }

        if (slaFiltro != null && !slaFiltro.isBlank() && !"TODOS".equalsIgnoreCase(slaFiltro)) {
            String st = slaFiltro.trim().toUpperCase();
            if ("ATIVOS".equals(st)) {
                sql.append(" AND (").append(EXPRESSAO_SLA_CALCULADO).append(") NOT IN ('CONCLUIDO', 'RECUSADO') ");
            } else {
                sql.append(" AND (").append(EXPRESSAO_SLA_CALCULADO).append(") = ? ");
                params.add(st);
            }
        }

        if (busca != null && !busca.isBlank()) {
            sql.append("""
                    AND (
                        LOWER(COALESCE(g.fornecedor, '')) LIKE ?
                        OR LOWER(COALESCE(g.cliente, '')) LIKE ?
                        OR LOWER(COALESCE(g.nf_ticket, '')) LIKE ?
                        OR LOWER(COALESCE(p.sigla, '')) LIKE ?
                        OR CAST(g.id AS TEXT) LIKE ?
                    )
                    """);
            String like = "%" + busca.trim().toLowerCase() + "%";
            params.add(like);
            params.add(like);
            params.add(like);
            params.add(like);
            params.add(like);
        }

        sql.append(" ORDER BY g.ultima_atualizacao ASC NULLS FIRST, g.id DESC ");

        List<GarantiaProcesso> lista = new ArrayList<>();
        try (Connection conn = Conexao.conectar();
             PreparedStatement ps = conn.prepareStatement(sql.toString())) {

            for (int i = 0; i < params.size(); i++) {
                ps.setObject(i + 1, params.get(i));
            }

            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    lista.add(mapRow(rs));
                }
            }
        }
        return lista;
    }

    public GarantiaProcesso buscarPorId(long id) throws Exception {
        String sql = SQL_BASE_SELECT + " WHERE g.id = ? ";
        try (Connection conn = Conexao.conectar();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, id);
            try (ResultSet rs = ps.executeQuery()) {
                if (rs.next()) {
                    return mapRow(rs);
                }
            }
        }
        return null;
    }

    public Map<String, Integer> obterContadoresSino(int idFilial) throws Exception {
        String sql = """
                SELECT
                    COUNT(*) FILTER (WHERE (%s) = 'URGENTE_15') AS urgente_15,
                    COUNT(*) FILTER (WHERE (%s) = 'SEM_DATA') AS sem_data,
                    COUNT(*) FILTER (WHERE (%s) = 'CONCLUIDO') AS concluidos,
                    COUNT(*) FILTER (WHERE (%s) = 'RECUSADO') AS recusados
                FROM garantia_processo g
                LEFT JOIN garantia_etapa e ON e.id = g.id_etapa
                LEFT JOIN garantia_sla s ON s.id = g.id_sla
                WHERE g.id_filial = ?
                """.formatted(
                EXPRESSAO_SLA_CALCULADO,
                EXPRESSAO_SLA_CALCULADO,
                EXPRESSAO_SLA_CALCULADO,
                EXPRESSAO_SLA_CALCULADO
        );

        Map<String, Integer> map = new LinkedHashMap<>();
        try (Connection conn = Conexao.conectar();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setInt(1, idFilial);
            try (ResultSet rs = ps.executeQuery()) {
                if (rs.next()) {
                    int urg = rs.getInt("urgente_15");
                    int sem = rs.getInt("sem_data");
                    int conc = rs.getInt("concluidos");
                    int rec = rs.getInt("recusados");
                    map.put("urgente15", urg);
                    map.put("semData", sem);
                    map.put("concluidos", conc);
                    map.put("recusados", rec);
                    map.put("totalAlertas", urg + sem);
                }
            }
        }
        return map;
    }

    public Integer buscarIdSlaPorCodigo(String codigo) throws Exception {
        if (codigo == null || codigo.isBlank()) return null;
        String sql = "SELECT id FROM garantia_sla WHERE UPPER(codigo) = ? AND ativo = TRUE LIMIT 1";
        try (Connection conn = Conexao.conectar();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, codigo.trim().toUpperCase());
            try (ResultSet rs = ps.executeQuery()) {
                if (rs.next()) {
                    return rs.getInt("id");
                }
            }
        }
        return null;
    }

    public long inserir(GarantiaProcesso g, String cobrancaInicial) throws Exception {
        String sql = """
                INSERT INTO garantia_processo (
                    id_filial, numero_ref, id_planejamento, id_etapa, id_sla,
                    fornecedor, cliente, nf_ticket, etapa_atual, status_atual,
                    proxima_acao, responsavel, data_entrega, ultima_atualizacao,
                    tipo_encerramento, situacao_registro, observacao_fixa
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                RETURNING id
                """;

        long novoId;
        try (Connection conn = Conexao.conectar();
             PreparedStatement ps = conn.prepareStatement(sql)) {

            int idx = 1;
            ps.setInt(idx++, g.getIdFilial());
            if (g.getNumeroRef() != null) ps.setInt(idx++, g.getNumeroRef()); else ps.setNull(idx++, Types.INTEGER);
            if (g.getIdPlanejamento() != null) ps.setInt(idx++, g.getIdPlanejamento()); else ps.setNull(idx++, Types.INTEGER);
            if (g.getIdEtapa() != null) ps.setInt(idx++, g.getIdEtapa()); else ps.setNull(idx++, Types.INTEGER);
            if (g.getIdSla() != null) ps.setInt(idx++, g.getIdSla()); else ps.setNull(idx++, Types.INTEGER);
            ps.setString(idx++, g.getFornecedor());
            ps.setString(idx++, g.getCliente());
            ps.setString(idx++, g.getNfTicket());
            ps.setString(idx++, g.getEtapaAtual());
            ps.setString(idx++, g.getStatusAtual());
            ps.setString(idx++, g.getProximaAcao());
            ps.setString(idx++, g.getResponsavel());
            if (g.getDataEntrega() != null) ps.setDate(idx++, Date.valueOf(g.getDataEntrega())); else ps.setNull(idx++, Types.DATE);
            if (g.getUltimaAtualizacao() != null) ps.setDate(idx++, Date.valueOf(g.getUltimaAtualizacao())); else ps.setNull(idx++, Types.DATE);
            ps.setString(idx++, g.getTipoEncerramento());
            ps.setString(idx++, g.getSituacaoRegistro() != null ? g.getSituacaoRegistro() : "VALIDO");
            ps.setString(idx++, g.getObservacaoFixa());

            try (ResultSet rs = ps.executeQuery()) {
                if (!rs.next()) throw new Exception("Falha ao obter ID da garantia inserida.");
                novoId = rs.getLong("id");
            }

            if (cobrancaInicial != null && !cobrancaInicial.isBlank()) {
                inserirHistorico(conn, novoId, g.getResponsavel(), cobrancaInicial.trim());
            }
        }
        return novoId;
    }

    public boolean atualizar(GarantiaProcesso g, String novaCobranca) throws Exception {
        String sql = """
                UPDATE garantia_processo
                SET numero_ref = ?,
                    id_planejamento = ?,
                    id_etapa = ?,
                    id_sla = ?,
                    fornecedor = ?,
                    cliente = ?,
                    nf_ticket = ?,
                    etapa_atual = ?,
                    status_atual = ?,
                    proxima_acao = ?,
                    responsavel = ?,
                    data_entrega = ?,
                    ultima_atualizacao = ?,
                    tipo_encerramento = ?,
                    situacao_registro = ?,
                    observacao_fixa = ?,
                    atualizado_em = NOW()
                WHERE id = ?
                """;

        try (Connection conn = Conexao.conectar();
             PreparedStatement ps = conn.prepareStatement(sql)) {

            int idx = 1;
            if (g.getNumeroRef() != null) ps.setInt(idx++, g.getNumeroRef()); else ps.setNull(idx++, Types.INTEGER);
            if (g.getIdPlanejamento() != null) ps.setInt(idx++, g.getIdPlanejamento()); else ps.setNull(idx++, Types.INTEGER);
            if (g.getIdEtapa() != null) ps.setInt(idx++, g.getIdEtapa()); else ps.setNull(idx++, Types.INTEGER);
            if (g.getIdSla() != null) ps.setInt(idx++, g.getIdSla()); else ps.setNull(idx++, Types.INTEGER);
            ps.setString(idx++, g.getFornecedor());
            ps.setString(idx++, g.getCliente());
            ps.setString(idx++, g.getNfTicket());
            ps.setString(idx++, g.getEtapaAtual());
            ps.setString(idx++, g.getStatusAtual());
            ps.setString(idx++, g.getProximaAcao());
            ps.setString(idx++, g.getResponsavel());
            if (g.getDataEntrega() != null) ps.setDate(idx++, Date.valueOf(g.getDataEntrega())); else ps.setNull(idx++, Types.DATE);
            if (g.getUltimaAtualizacao() != null) ps.setDate(idx++, Date.valueOf(g.getUltimaAtualizacao())); else ps.setNull(idx++, Types.DATE);
            ps.setString(idx++, g.getTipoEncerramento());
            ps.setString(idx++, g.getSituacaoRegistro() != null ? g.getSituacaoRegistro() : "VALIDO");
            ps.setString(idx++, g.getObservacaoFixa());
            ps.setLong(idx++, g.getId());

            int rows = ps.executeUpdate();
            if (rows > 0 && novaCobranca != null && !novaCobranca.isBlank()) {
                inserirHistorico(conn, g.getId(), g.getResponsavel(), novaCobranca.trim());
            }
            return rows > 0;
        }
    }

    public List<GarantiaHistorico> listarHistorico(long idGarantia) throws Exception {
        String sql = """
                SELECT id, id_garantia, data_evento, responsavel, descricao_cobranca
                FROM garantia_historico
                WHERE id_garantia = ?
                ORDER BY data_evento DESC, id DESC
                """;
        List<GarantiaHistorico> lista = new ArrayList<>();
        try (Connection conn = Conexao.conectar();
             PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, idGarantia);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    GarantiaHistorico h = new GarantiaHistorico();
                    h.setId(rs.getLong("id"));
                    h.setIdGarantia(rs.getLong("id_garantia"));
                    if (rs.getTimestamp("data_evento") != null) {
                        h.setDataEvento(rs.getTimestamp("data_evento").toLocalDateTime());
                    }
                    h.setResponsavel(rs.getString("responsavel"));
                    h.setDescricaoCobranca(rs.getString("descricao_cobranca"));
                    lista.add(h);
                }
            }
        }
        return lista;
    }

    private void inserirHistorico(Connection conn, long idGarantia, String responsavel, String descricao) throws Exception {
        String sql = """
                INSERT INTO garantia_historico (id_garantia, responsavel, descricao_cobranca)
                VALUES (?, ?, ?)
                """;
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setLong(1, idGarantia);
            ps.setString(2, responsavel);
            ps.setString(3, descricao);
            ps.executeUpdate();
        }
    }

    private GarantiaProcesso mapRow(ResultSet rs) throws Exception {
        GarantiaProcesso g = new GarantiaProcesso();
        g.setId(rs.getLong("id"));
        g.setIdFilial(rs.getInt("id_filial"));

        int numRef = rs.getInt("numero_ref");
        g.setNumeroRef(rs.wasNull() ? null : numRef);

        int idPlan = rs.getInt("id_planejamento");
        if (!rs.wasNull()) {
            g.setIdPlanejamento(idPlan);
            Planejamento p = new Planejamento();
            p.setId(idPlan);
            p.setSigla(rs.getString("plan_sigla"));
            p.setDescricao(rs.getString("plan_descricao"));
            g.setPlanejamento(p);
        }

        int idEtapa = rs.getInt("id_etapa");
        if (!rs.wasNull()) {
            g.setIdEtapa(idEtapa);
            GarantiaEtapa e = new GarantiaEtapa();
            e.setId(idEtapa);
            e.setCodigo(rs.getString("etapa_codigo"));
            e.setDescricao(rs.getString("etapa_descricao"));
            e.setOrdem(rs.getInt("etapa_ordem"));
            e.setFinalizadora(rs.getBoolean("etapa_finalizadora"));
            g.setEtapa(e);
        }

        int idSla = rs.getInt("id_sla");
        if (!rs.wasNull()) {
            g.setIdSla(idSla);
        }
        g.setCodigoSla(rs.getString("sla_codigo"));

        g.setFornecedor(rs.getString("fornecedor"));
        g.setCliente(rs.getString("cliente"));
        g.setNfTicket(rs.getString("nf_ticket"));
        g.setEtapaAtual(rs.getString("etapa_atual"));
        g.setStatusAtual(rs.getString("status_atual"));
        g.setProximaAcao(rs.getString("proxima_acao"));
        g.setResponsavel(rs.getString("responsavel"));

        Date dtEntrega = rs.getDate("data_entrega");
        if (dtEntrega != null) g.setDataEntrega(dtEntrega.toLocalDate());

        Date dtAtual = rs.getDate("ultima_atualizacao");
        if (dtAtual != null) g.setUltimaAtualizacao(dtAtual.toLocalDate());

        g.setTipoEncerramento(rs.getString("tipo_encerramento"));
        g.setSituacaoRegistro(rs.getString("situacao_registro"));
        g.setObservacaoFixa(rs.getString("observacao_fixa"));

        int dias = rs.getInt("dias_sem_atualizacao");
        g.setDiasSemAtualizacao(rs.wasNull() ? null : dias);
        g.setSlaStatus(rs.getString("sla_status"));

        return g;
    }
}