import {
  addTicketReply,
  createTicket,
  getTicketById,
  listAllTickets,
  listMyTickets,
  updateTicketStatus,
} from './ticket.service.js';

export const create = async (req, res, next) => {
  try {
    const ticket = await createTicket(req.user, req.body || {});
    return res.status(201).json({ ticket });
  } catch (error) {
    return next(error);
  }
};

export const getMine = async (req, res, next) => {
  try {
    const tickets = await listMyTickets(req.user);
    return res.status(200).json({ tickets });
  } catch (error) {
    return next(error);
  }
};

export const getAll = async (req, res, next) => {
  try {
    const tickets = await listAllTickets({
      status: req.query.status?.trim() || undefined,
      category: req.query.category?.trim() || undefined,
    });
    return res.status(200).json({ tickets });
  } catch (error) {
    return next(error);
  }
};

export const getOne = async (req, res, next) => {
  try {
    const ticket = await getTicketById(req.params.id, req.user);
    return res.status(200).json({ ticket });
  } catch (error) {
    return next(error);
  }
};

export const reply = async (req, res, next) => {
  try {
    const ticket = await addTicketReply(req.params.id, req.user, req.body?.message);
    return res.status(200).json({ ticket });
  } catch (error) {
    return next(error);
  }
};

export const changeStatus = async (req, res, next) => {
  try {
    const ticket = await updateTicketStatus(req.params.id, req.body?.status);
    return res.status(200).json({ ticket });
  } catch (error) {
    return next(error);
  }
};
