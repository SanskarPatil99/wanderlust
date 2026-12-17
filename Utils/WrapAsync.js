// Wraps an async route handler so rejected promises reach Express' error handler
module.exports = (fn) => {
    return (req, res, next) => {
        Promise.resolve(fn(req, res, next)).catch(next);
    };
};