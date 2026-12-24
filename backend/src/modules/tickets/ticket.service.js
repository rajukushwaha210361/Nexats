import Ticket from './ticket.model.js';

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const generateTicketNumber = async () => {
  const latest = await Ticket.findOne({ ticketNumber: { $regex: /^TKT-\d+$/ } })
    .sort({ createdAt: -1 })
    .select('ticketNumber')
    .lean();

  let seq = 1001;
  if (latest?.ticketNumber) {
    const parsed = Number.parseInt(latest.ticketNumber.replace('TKT-', ''), 10);
    if (!Number.isNaN(parsed) && parsed >= 1001) {
      seq = parsed + 1;
    }
  }
  return `TKT-${seq}`;
};

export const createTicket = async (user, { subject, category = 'general', priority = 'medium', message }) => {
  if (!subject || !message) {
    throw createHttpError(400, 'Subject and message are required.');
  }

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const ticketNumber = await generateTicketNumber();
    try {
      return await Ticket.create({
        ticketNumber,
        userId: user._id,
        subject: String(subject).trim(),
        category,
        priority,
        status: 'open',
        messages: [
          {
            senderId: user._id,
            senderName: user.name,
            senderRole: user.role,
            body: String(message).trim(),
          },
        ],
      });
    } catch (error) {
      if (error.code === 11000 && error.keyPattern?.ticketNumber && attempt < 4) {
        continue;
      }
      throw error;
    }
  }

  throw createHttpError(500, 'Could not generate ticket number. Please try again.');
};

export const listMyTickets = async (user) => {
  return Ticket.find({ userId: user._id }).sort({ updatedAt: -1 });
};

export const listAllTickets = async ({ status, category } = {}) => {
  const filter = {};
  if (status) filter.status = status;
  if (category) filter.category = category;
  return Ticket.find(filter)
    .populate('userId', 'name email role')
    .sort({ updatedAt: -1 });
};

const isTicketStaff = (user) =>
  user.role === 'admin' ||
  (user.role === 'employee' &&
    Array.isArray(user.permissions) &&
    user.permissions.includes('manage_tickets'));

export const getTicketById = async (id, user) => {
  const ticket = await Ticket.findById(id).populate('userId', 'name email role');
  if (!ticket) throw createHttpError(404, 'Ticket not found.');

  const isOwner = ticket.userId?._id?.toString() === user._id.toString();
  if (!isOwner && !isTicketStaff(user)) {
    throw createHttpError(403, 'You do not have access to this ticket.');
  }
  return ticket;
};

export const addTicketReply = async (id, user, body) => {
  const trimmed = String(body || '').trim();
  if (!trimmed) throw createHttpError(400, 'Reply message cannot be empty.');

  const ticket = await Ticket.findById(id);
  if (!ticket) throw createHttpError(404, 'Ticket not found.');

  const isOwner = ticket.userId.toString() === user._id.toString();
  const staff = isTicketStaff(user);
  if (!isOwner && !staff) {
    throw createHttpError(403, 'You cannot reply to this ticket.');
  }

  ticket.messages.push({
    senderId: user._id,
    senderName: user.name,
    senderRole: user.role,
    body: trimmed,
  });

  if (staff && ticket.status === 'open') {
    ticket.status = 'in_progress';
  } else if (isOwner && ticket.status === 'resolved') {
    ticket.status = 'open';
  }

  await ticket.save();
  return ticket;
};

export const updateTicketStatus = async (id, status) => {
  const allowed = ['open', 'in_progress', 'resolved', 'closed'];
  if (!allowed.includes(status)) {
    throw createHttpError(400, `Status must be one of: ${allowed.join(', ')}.`);
  }

  const ticket = await Ticket.findByIdAndUpdate(
    id,
    { status },
    { new: true, runValidators: true },
  ).populate('userId', 'name email role');

  if (!ticket) throw createHttpError(404, 'Ticket not found.');
  return ticket;
};
