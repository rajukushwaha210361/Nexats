import {
  approveFinalSubmission,
  createTask,
  deleteTask,
  getStudentSubmissions,
  getStudentTasks,
  getWeeklyTasksForProgram,
  listFinalSubmissions,
  listSubmissionsForReview,
  listTasks,
  requestFinalSubmissionChanges,
  reviewSubmission,
  saveWeeklyTasksForProgram,
  submitTask,
  updateTask,
} from './assignment.service.js';

export const getTasks = async (req, res, next) => {
  try {
    if (req.user.role === 'student') {
      const result = await getStudentTasks(req.user);
      return res.status(200).json(result);
    }
    const tasks = await listTasks({
      programId: req.query.programId?.trim() || undefined,
    });
    return res.status(200).json({ tasks });
  } catch (error) {
    return next(error);
  }
};

export const create = async (req, res, next) => {
  try {
    const task = await createTask(req.body || {});
    return res.status(201).json({ task });
  } catch (error) {
    return next(error);
  }
};

export const update = async (req, res, next) => {
  try {
    const task = await updateTask(req.params.id, req.body || {});
    return res.status(200).json({ task });
  } catch (error) {
    return next(error);
  }
};

export const remove = async (req, res, next) => {
  try {
    await deleteTask(req.params.id);
    return res.status(200).json({ status: 'ok', message: 'Task deleted.' });
  } catch (error) {
    return next(error);
  }
};

export const getMyTasks = async (req, res, next) => {
  try {
    const data = await getStudentTasks(req.user);
    return res.status(200).json(data);
  } catch (error) {
    return next(error);
  }
};

export const getMySubmissions = async (req, res, next) => {
  try {
    const submissions = await getStudentSubmissions(req.user);
    return res.status(200).json({ submissions });
  } catch (error) {
    return next(error);
  }
};

export const submit = async (req, res, next) => {
  try {
    const submission = await submitTask(req.params.id, req.body || {}, req.user);
    return res.status(201).json({ submission });
  } catch (error) {
    return next(error);
  }
};

export const getSubmissionsQueue = async (req, res, next) => {
  try {
    const submissions = await listSubmissionsForReview({
      status: req.query.status?.trim() || undefined,
      programId: req.query.programId?.trim() || undefined,
      taskId: req.query.taskId?.trim() || undefined,
      search: req.query.search?.trim() || undefined,
    });
    return res.status(200).json({ submissions });
  } catch (error) {
    return next(error);
  }
};

export const review = async (req, res, next) => {
  try {
    const submission = await reviewSubmission(req.params.id, req.body || {}, req.user);
    return res.status(200).json({ submission });
  } catch (error) {
    return next(error);
  }
};

export const getProgramWeeklyTasks = async (req, res, next) => {
  try {
    const data = await getWeeklyTasksForProgram(req.params.programId, req.user);
    return res.status(200).json(data);
  } catch (error) {
    return next(error);
  }
};

export const saveProgramWeeklyTasks = async (req, res, next) => {
  try {
    const data = await saveWeeklyTasksForProgram(req.params.programId, req.body?.weeks);
    return res.status(200).json(data);
  } catch (error) {
    return next(error);
  }
};

export const getFinalSubmissionsQueue = async (req, res, next) => {
  try {
    const submissions = await listFinalSubmissions({
      status: req.query.status?.trim() || undefined,
      programId: req.query.programId?.trim() || undefined,
      search: req.query.search?.trim() || undefined,
    });
    return res.status(200).json({ submissions });
  } catch (error) {
    return next(error);
  }
};

export const approveFinal = async (req, res, next) => {
  try {
    const result = await approveFinalSubmission(req.params.id, req.user);
    return res.status(200).json(result);
  } catch (error) {
    return next(error);
  }
};

export const requestChangesFinal = async (req, res, next) => {
  try {
    const submission = await requestFinalSubmissionChanges(
      req.params.id,
      req.body?.feedback,
      req.user,
    );
    return res.status(200).json({ submission });
  } catch (error) {
    return next(error);
  }
};
