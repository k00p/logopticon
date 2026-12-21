// Version of the baked library.json shape. Bump when the shape changes.
// 3: each book carries a baked `tagging`, and the file lists the tag vocabulary.
// 4: vocabulary tags carry their avoid or penalty `signal`, and `tagGroups` names the groups.
// 5: no radial layout (camp, regions, bays, book slots); the browser lays out every layout.
// 6: live candidates join the books (status `candidate`), books may carry
//    a `recommendation`, and `candidateCount` counts the pool.
// 7: books carry `workId` (from books.csv) and, when John changed their status, a `statusHistory`.
export const LIBRARY_FILE_VERSION = 7;
