package dao;

import conexao.Conexao;
import model.GarantiaEtapa;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.util.ArrayList;
import java.util.List;

public class GarantiaEtapaDAO {

    public List<GarantiaEtapa> listarAtivas() throws Exception {
        String sql = """
                SELECT id, codigo, descricao, ordem, finalizadora, ativo
                FROM garantia_etapa
                WHERE ativo = TRUE
                ORDER BY ordem ASC, id ASC
                """;

        List<GarantiaEtapa> lista = new ArrayList<>();
        try (Connection conn = Conexao.conectar();
             PreparedStatement ps = conn.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {

            while (rs.next()) {
                GarantiaEtapa e = new GarantiaEtapa();
                e.setId(rs.getInt("id"));
                e.setCodigo(rs.getString("codigo"));
                e.setDescricao(rs.getString("descricao"));
                e.setOrdem(rs.getInt("ordem"));
                e.setFinalizadora(rs.getBoolean("finalizadora"));
                e.setAtivo(rs.getBoolean("ativo"));
                lista.add(e);
            }
        }
        return lista;
    }
}