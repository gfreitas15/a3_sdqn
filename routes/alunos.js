import express from "express";
import prisma from "../utils/prisma.js";

const router = express.Router();

// Só aceita os campos do aluno; os ausentes (undefined) são ignorados pelo Prisma
const dados = ({ nome, email, telefone, nivel } = {}) => ({ nome, email, telefone, nivel });

// true quando o nome foi enviado mas está vazio ou só com espaços
const nomeVazio = (body) => typeof body?.nome === "string" && body.nome.trim() === "";

// GET /alunos
router.get("/", async (req, res) => {
  try {
    const alunos = await prisma.aluno.findMany({ orderBy: { nome: "asc" } });
    res.json(alunos);
  } catch (erro) {
    console.error(erro);
    res.status(500).json({ erro: "Erro ao listar alunos" });
  }
});

// GET /alunos/:id
router.get("/:id", async (req, res) => {
  try {
    const aluno = await prisma.aluno.findUnique({ where: { id: Number(req.params.id) } });
    if (!aluno) return res.status(404).json({ erro: "Aluno não encontrado" });
    res.json(aluno);
  } catch (erro) {
    console.error(erro);
    res.status(500).json({ erro: "Erro ao buscar aluno" });
  }
});

// GET /alunos/:id/aulas (lista as aulas em que o aluno está inscrito)
router.get("/:id/aulas", async (req, res) => {
  try {
    const aluno = await prisma.aluno.findUnique({
      where: { id: Number(req.params.id) },
      include: { inscricoes: { include: { aula: true }, orderBy: { dataInscricao: "asc" } } },
    });
    if (!aluno) return res.status(404).json({ erro: "Aluno não encontrado" });
    res.json(aluno.inscricoes.map((i) => ({ ...i.aula, dataInscricao: i.dataInscricao })));
  } catch (erro) {
    console.error(erro);
    res.status(500).json({ erro: "Erro ao listar aulas do aluno" });
  }
});

// POST /alunos
router.post("/", async (req, res) => {
  if (nomeVazio(req.body)) return res.status(400).json({ erro: "O nome não pode ser vazio" });
  try {
    const aluno = await prisma.aluno.create({ data: dados(req.body) });
    res.status(201).json(aluno);
  } catch (erro) {
    console.error(erro);
    if (erro.code === "P2002") return res.status(409).json({ erro: "Já existe um aluno com esse email" });
    res.status(400).json({ erro: "Dados do aluno inválidos" });
  }
});

// PUT /alunos/:id (aceita atualização parcial)
router.put("/:id", async (req, res) => {
  if (nomeVazio(req.body)) return res.status(400).json({ erro: "O nome não pode ser vazio" });
  try {
    const aluno = await prisma.aluno.update({
      where: { id: Number(req.params.id) },
      data: dados(req.body),
    });
    res.json(aluno);
  } catch (erro) {
    console.error(erro);
    if (erro.code === "P2002") return res.status(409).json({ erro: "Já existe um aluno com esse email" });
    if (erro.code === "P2025") return res.status(404).json({ erro: "Aluno não encontrado" });
    res.status(400).json({ erro: "Não foi possível atualizar o aluno" });
  }
});

// DELETE /alunos/:id (as inscrições do aluno são removidas em cascata)
router.delete("/:id", async (req, res) => {
  try {
    await prisma.aluno.delete({ where: { id: Number(req.params.id) } });
    res.json({ mensagem: "Aluno removido com sucesso" });
  } catch (erro) {
    console.error(erro);
    res.status(404).json({ erro: "Aluno não encontrado" });
  }
});

export default router;
